<?php
/* Sends email through an SMTP account (cPanel: Email Accounts) or, if none is set, PHP's mail().
   Small on purpose: TLS (465) or STARTTLS (587), AUTH LOGIN, one HTML message with a text part. */
declare(strict_types=1);

final class Mailer
{
  /** @return array{ok:bool, error?:string} */
  public static function send(string $to, string $subject, string $html, string $text): array
  {
    $from = (string)cfg('mail_from', 'no-reply@' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
    $name = (string)cfg('mail_from_name', 'LabGhor');
    if (!filter_var($to, FILTER_VALIDATE_EMAIL) || !filter_var($from, FILTER_VALIDATE_EMAIL)) return ['ok' => false, 'error' => 'bad_address'];
    $boundary = 'b' . bin2hex(random_bytes(12));
    $headers = [
      'From: ' . self::encode($name) . " <$from>",
      "Reply-To: $from",
      'MIME-Version: 1.0',
      "Content-Type: multipart/alternative; boundary=\"$boundary\"",
      'Date: ' . date('r'),
      'Message-ID: <' . bin2hex(random_bytes(10)) . '@' . substr(strrchr($from, '@'), 1) . '>',
    ];
    $body = "--$boundary\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($text))
          . "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html))
          . "--$boundary--\r\n";
    $host = (string)cfg('smtp_host', '');
    if ($host === '') {
      $ok = @mail($to, self::encode($subject), $body, implode("\r\n", $headers), '-f' . $from);
      return $ok ? ['ok' => true] : ['ok' => false, 'error' => 'mail_function_failed'];
    }
    return self::smtp($host, (int)cfg('smtp_port', 465), (string)cfg('smtp_user', ''), (string)cfg('smtp_pass', ''), $from, $to,
      array_merge($headers, ["To: <$to>", 'Subject: ' . self::encode($subject)]), $body);
  }

  private static function encode(string $s): string { return '=?UTF-8?B?' . base64_encode($s) . '?='; }

  private static function smtp(string $host, int $port, string $user, string $pass, string $from, string $to, array $headers, string $body): array
  {
    $remote = ($port === 465 ? 'ssl://' : 'tcp://') . $host . ':' . $port;
    $ctx = stream_context_create(['ssl' => ['verify_peer' => true, 'verify_peer_name' => true, 'SNI_enabled' => true]]);
    $fp = @stream_socket_client($remote, $errno, $errstr, 15, STREAM_CLIENT_CONNECT, $ctx);
    if (!$fp) return ['ok' => false, 'error' => "connect: $errstr"];
    stream_set_timeout($fp, 20);
    $read = function () use ($fp): string { $out = ''; while (($line = fgets($fp, 1024)) !== false) { $out .= $line; if (isset($line[3]) && $line[3] === ' ') break; } return $out; };
    $cmd = function (string $c, array $want) use ($fp, $read): string {
      if ($c !== '') fwrite($fp, $c . "\r\n");
      $r = $read(); $code = (int)substr($r, 0, 3);
      if (!in_array($code, $want, true)) throw new RuntimeException(trim(($c ? strtok($c, ' ') . ': ' : '') . $r));
      return $r;
    };
    try {
      $cmd('', [220]);
      $ehlo = 'EHLO ' . (gethostname() ?: 'localhost');
      $caps = $cmd($ehlo, [250]);
      if ($port !== 465 && stripos($caps, 'STARTTLS') !== false) {
        $cmd('STARTTLS', [220]);
        if (!stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLSv1_2_CLIENT | STREAM_CRYPTO_METHOD_TLSv1_3_CLIENT)) throw new RuntimeException('starttls failed');
        $cmd($ehlo, [250]);
      }
      if ($user !== '') { $cmd('AUTH LOGIN', [334]); $cmd(base64_encode($user), [334]); $cmd(base64_encode($pass), [235]); }
      $cmd("MAIL FROM:<$from>", [250]);
      $cmd("RCPT TO:<$to>", [250, 251]);
      $cmd('DATA', [354]);
      $data = implode("\r\n", $headers) . "\r\n\r\n" . preg_replace('/^\./m', '..', $body);
      $cmd($data . "\r\n.", [250]);
      $cmd('QUIT', [221]);
      fclose($fp);
      return ['ok' => true];
    } catch (Throwable $e) {
      @fclose($fp);
      error_log('Mailer: ' . $e->getMessage());
      return ['ok' => false, 'error' => 'smtp'];
    }
  }
}
