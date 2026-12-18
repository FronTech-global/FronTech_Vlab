/* Bangla / English strings */
(function () {
  const S = {
    appName: ['FronTech VLab', 'FronTech VLab'],
    tagline: ['বাংলাদেশের সিলেবাসে ইঞ্জিনিয়ারিং ভার্চুয়াল ল্যাব', 'Engineering virtual lab for the Bangladesh syllabus'],
    tabElec: ['ইলেকট্রনিক্স ল্যাব', 'Electronics lab'],
    tabRobot: ['রোবোটিক্স ল্যাব', 'Robotics lab'],
    tabTeacher: ['শিক্ষক', 'Teacher'],
    select: ['নির্বাচন', 'Select'], wire: ['তার', 'Wire'], del: ['মুছুন', 'Delete'], rotate: ['ঘোরান', 'Rotate'],
    run: ['চালান', 'Run'], pause: ['থামান', 'Pause'], reset: ['রিসেট', 'Reset'], clear: ['সব মুছুন', 'Clear all'],
    undo: ['আনডু', 'Undo'], redo: ['রিডু', 'Redo'], diagnose: ['সমস্যা খুঁজুন', 'Diagnose'], zoomIn: ['বড়', 'Zoom in'], zoomOut: ['ছোট', 'Zoom out'],
    speed: ['গতি', 'Speed'], simTime: ['সিম সময়', 'Sim time'],
    parts: ['যন্ত্রাংশ', 'Parts'],
    panelExp: ['এক্সপেরিমেন্ট', 'Experiments'], panelProps: ['প্রপার্টি ও মিটার', 'Properties & meter'],
    noSel: ['কোনো যন্ত্রাংশ বাছাই করা নেই। ক্লিক করে বাছাই করুন, তারপর মান বদলান।', 'Nothing selected. Click a part to edit its values.'],
    voltage: ['ভোল্টেজ', 'Voltage'], current: ['কারেন্ট', 'Current'], power: ['পাওয়ার', 'Power'],
    scope: ['অসিলোস্কোপ', 'Oscilloscope'], tdiv: ['সময়/ঘর', 'Time/div'], vdiv: ['ভোল্ট/ঘর', 'Volts/div'], trig: ['ট্রিগার', 'Trigger'],
    chA: ['চ্যানেল A', 'Channel A'], chB: ['চ্যানেল B', 'Channel B'], auto: ['অটো', 'Auto'],
    vmax: ['সর্বোচ্চ', 'Max'], vmin: ['সর্বনিম্ন', 'Min'], vpp: ['Vpp', 'Vpp'], vavg: ['গড়', 'Avg'], vrms: ['RMS', 'RMS'], freq: ['কম্পাঙ্ক', 'Freq'],
    hintPlace: ['গ্রিডে ক্লিক করে বসান। R চাপলে ঘুরবে, Esc চাপলে বাতিল।', 'Click the grid to place. R rotates, Esc cancels.'],
    hintWire: ['একটা বিন্দুতে ক্লিক করে তার শুরু করুন, পরের বিন্দুতে ক্লিক করুন। ডাবল-ক্লিক বা Esc দিলে তার শেষ।', 'Click a point to start a wire, click again to bend. Double-click or Esc ends it.'],
    hintDel: ['যন্ত্রাংশ বা তারে ক্লিক করলে মুছে যাবে।', 'Click a part or wire to delete it.'],
    hintSel: ['ক্লিক করে বাছাই, টেনে সরান। খালি জায়গা টানলে পুরো বোর্ড সরে।', 'Click to select, drag to move. Drag empty space to pan.'],
    diagTitle: ['সার্কিট পরীক্ষা', 'Circuit check'], diagOk: ['কোনো সমস্যা পাওয়া যায়নি। সার্কিট চালানোর জন্য প্রস্তুত।', 'No problems found. The circuit is ready to run.'],
    d_noground: ['গ্রাউন্ড নেই। একটা গ্রাউন্ড (⏚) যোগ করুন, না হলে ভোল্টেজ মাপার রেফারেন্স থাকে না।', 'No ground. Add a ground (⏚) so voltages have a reference.'],
    d_openpin: ['এই যন্ত্রাংশের একটা পিন কোথাও লাগানো নেই (খোলা)। তার দিয়ে যুক্ত করুন।', 'A pin of this part is not connected. Wire it up.'],
    d_shortsrc: ['সোর্সের দুই প্রান্ত সরাসরি জোড়া (শর্ট সার্কিট)। আসল ল্যাবে এতে সোর্স নষ্ট হতো।', 'The source terminals are shorted together. In a real lab this would damage the supply.'],
    d_singular: ['সার্কিট সমাধান করা যাচ্ছে না। সাধারণত দুইটা ভোল্টেজ সোর্স সমান্তরালে বা শুধু ক্যাপাসিটর দিয়ে আটকানো নোড থাকলে এটা হয়।', 'The circuit cannot be solved. Usually two voltage sources in parallel, or a node held only by capacitors.'],
    d_ledburn: ['LED-এ কারেন্ট ৩০ mA-এর বেশি, আসল LED পুড়ে যেত। সিরিজে রেজিস্টর দিন (যেমন ৩৩০ Ω)।', 'LED current is above 30 mA; a real LED would burn. Add a series resistor (e.g. 330 Ω).'],
    d_rhot: ['রেজিস্টরে পাওয়ার ০.২৫ W-এর বেশি, সাধারণ ১/৪ W রেজিস্টর গরম হয়ে যাবে।', 'Resistor dissipates more than 0.25 W; a standard 1/4 W resistor would overheat.'],
    d_noprobe: ['অসিলোস্কোপে কিছু দেখতে চাইলে প্রোব A বা B কোনো নোডে বসান।', 'Place probe A or B on a node to see it on the oscilloscope.'],
    expList: ['গাইডেড এক্সপেরিমেন্ট', 'Guided experiments'],
    back: ['← তালিকা', '← List'], objective: ['উদ্দেশ্য', 'Objective'], procedure: ['কার্যপ্রণালী', 'Procedure'], dataTable: ['ডেটা টেবিল', 'Data table'],
    yourValues: ['আপনার সার্কিটের মান', 'Your circuit values'],
    check: ['উত্তর যাচাই', 'Check answers'], report: ['ল্যাব রিপোর্ট', 'Lab report'], submit: ['জমা কোড তৈরি', 'Make submission code'],
    loadCircuit: ['সার্কিট আবার বসান', 'Reload circuit'],
    correct: ['সঠিক', 'Correct'], wrong: ['আবার মাপুন', 'Measure again'], expected: ['প্রত্যাশিত', 'Expected'],
    score: ['স্কোর', 'Score'], attempts: ['চেষ্টা', 'Attempts'],
    viva: ['ভাইভা প্রশ্ন', 'Viva questions'],
    studentName: ['নাম', 'Name'], studentId: ['স্টুডেন্ট আইডি', 'Student ID'], start: ['শুরু করুন', 'Start'],
    assignTitle: ['অ্যাসাইনমেন্ট', 'Assignment'],
    assignIntro: ['আপনার শিক্ষক এই এক্সপেরিমেন্টটা দিয়েছেন। আপনার আইডি দিয়ে শুরু করলে আপনি নিজের আলাদা মান পাবেন।', 'Your teacher assigned this experiment. Start with your ID to get your own values.'],
    copy: ['কপি', 'Copy'], copied: ['কপি হয়েছে', 'Copied'], close: ['বন্ধ', 'Close'], print: ['প্রিন্ট', 'Print'],
    subCodeNote: ['এই কোডটা কপি করে শিক্ষককে পাঠান (ইমেইল, Google Classroom বা মেসেঞ্জারে)।', 'Copy this code and send it to your teacher (email, Google Classroom or Messenger).'],
    tNew: ['নতুন অ্যাসাইনমেন্ট', 'New assignment'], tExp: ['এক্সপেরিমেন্ট', 'Experiment'], tCode: ['অ্যাসাইনমেন্ট কোড', 'Assignment code'], tMake: ['লিংক তৈরি', 'Make link'],
    tLink: ['শিক্ষার্থীদের এই লিংক দিন', 'Give students this link'],
    tCheck: ['জমা পড়া কাজ যাচাই', 'Grade submissions'], tPaste: ['শিক্ষার্থীদের জমা কোড এখানে পেস্ট করুন, প্রতি লাইনে একটা', 'Paste student submission codes here, one per line'],
    tGrade: ['গ্রেড করুন', 'Grade'], tCsv: ['CSV কপি', 'Copy CSV'],
    tHow: ['প্রত্যেক শিক্ষার্থী আইডি অনুযায়ী আলাদা রেজিস্টর, ক্যাপাসিটর ও সোর্সের মান পায়। তাই অন্যের মান কপি করলে ভুল ধরা পড়ে। গ্রেডিং পুরোপুরি এই ব্রাউজারেই হয়, কোনো সার্ভার লাগে না।', 'Each student gets different component values from their ID, so copied readings fail. Grading runs entirely in this browser; no server needed.'],
    invalidCode: ['কোড ভুল বা নষ্ট', 'Invalid or damaged code'],
    rCode: ['কোড', 'Code'], rRun: ['চালান', 'Run'], rStop: ['থামান', 'Stop'], rReset: ['রিসেট', 'Reset'], rExample: ['উদাহরণ', 'Example'], rArena: ['মাঠ', 'Arena'],
    rSerial: ['সিরিয়াল মনিটর', 'Serial monitor'], rPins: ['পিন ও সেন্সর', 'Pins & sensors'], rWiring: ['রোবটের ওয়্যারিং', 'Robot wiring'],
    rLap: ['ল্যাপ', 'Lap'], rTrail: ['পথ দেখান', 'Show trail'], rCrash: ['ধাক্কা লেগেছে!', 'Crashed!'],
    sample: ['নমুনা মান — নিজের মাপা মান বসান', 'Sample values — enter your own readings'],
    on: ['চালু', 'On'], off: ['বন্ধ', 'Off']
  };
  let lang = 'bn';
  try { lang = localStorage.getItem('vlab.lang') || 'bn'; } catch (e) {}
  const I = {
    get lang() { return lang; },
    set(l) { lang = l; try { localStorage.setItem('vlab.lang', l); } catch (e) {} document.documentElement.lang = l; I.apply(); window.dispatchEvent(new Event('langchange')); },
    add(d) { Object.assign(S, d); },
    t(k) { const v = S[k]; return v ? v[lang === 'bn' ? 0 : 1] : k; },
    pick(o) { return o == null ? '' : (typeof o === 'string' ? o : (o[lang] || o.en || o.bn)); },
    apply(root) {
      (root || document).querySelectorAll('[data-i18n]').forEach(el => { el.textContent = I.t(el.dataset.i18n); });
      (root || document).querySelectorAll('[data-i18n-title]').forEach(el => { el.title = I.t(el.dataset.i18nTitle); el.setAttribute('aria-label', el.title); });
      (root || document).querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = I.t(el.dataset.i18nPh); });
    }
  };
  window.I18N = I;
})();
