"""Browser test: teacher sets a live camera exam, student takes it, leaves the screen, teacher watches; feedback with screenshot.
python3 tests/ui_exam.py http://127.0.0.1:8099/"""
import asyncio, sys, time
from playwright.async_api import async_playwright
B = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8099/').rstrip('/') + '/'
OUT = '/tmp/ui'
async def main():
    import os; os.makedirs(OUT, exist_ok=True)
    errs = []; u = str(int(time.time()))
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'), args=['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'])
        async def page():
            ctx = await br.new_context(viewport={'width': 1366, 'height': 860}, permissions=['camera'])
            pg = await ctx.new_page()
            pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
            pg.on('console', lambda m: errs.append('console ' + m.text) if m.type == 'error' else None)
            return pg
        T = await page()
        await T.goto(B + '#register'); await T.wait_for_timeout(700)
        await T.fill('#a_name', 'Dr. Nasrin'); await T.fill('#a_email', f'ui{u}@uni.test'); await T.fill('#a_pass', 'teach12345')
        await T.check('input[name=a_role][value=teacher]'); await T.fill('#a_inst', 'DU'); await T.check('#a_consent')
        await T.click('#authform button[type=submit]'); await T.wait_for_timeout(800)
        await T.fill('#c_name', 'EEE 2104'); await T.click('#newclass button'); await T.wait_for_timeout(800)
        link = await T.input_value('.joinbox input')
        await T.fill('#as_title', 'Live quiz: divider'); await T.select_option('#as_exp', 'e1')
        await T.check('input[name=as_del][value=live]'); await T.fill('#as_dur', '20')
        await T.select_option('#as_leave', 'end'); await T.fill('#as_maxl', '1'); await T.check('#as_cam'); await T.check('#as_full')
        await T.screenshot(path=f'{OUT}/1_teacher_form.png', full_page=True)
        await T.click('#newasg button[type=submit]'); await T.wait_for_timeout(800)
        mon = await T.locator('a[href^="#monitor-"]').first.get_attribute('href'); print('monitor link', mon)
        S = await page()
        await S.goto(link); await S.wait_for_timeout(700); await S.click('#jr'); await S.wait_for_timeout(300)
        await S.fill('#a_name', 'Rafi Hasan'); await S.fill('#a_email', f'uis{u}@st.test'); await S.fill('#a_pass', 'stud12345'); await S.fill('#a_sno', '2021-1'); await S.check('#a_consent')
        await S.click('#authform button[type=submit]'); await S.wait_for_timeout(1200)
        aid = mon.split('-')[1]
        await S.goto(B + f'#asg-{aid}'); await S.wait_for_timeout(1500)
        await S.screenshot(path=f'{OUT}/2_student_gate.png')
        print('gate shown:', await S.locator('#modal:not([hidden]) .rules').count() == 1)
        await S.locator('#modal button.primary').click(); await S.wait_for_timeout(2500)
        print('exam bar:', (await S.locator('#exambar').inner_text()).replace('\n', ' '), '| camera preview visible:', await S.locator('#campip').is_visible())
        await S.screenshot(path=f'{OUT}/3_student_exam.png')
        # leave the screen once (allowed), then a second time (ends the exam)
        await S.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await S.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
        await S.wait_for_timeout(600); await S.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))")
        await S.wait_for_timeout(600); print('warning after 1st leave:', await S.locator('#examwarn').is_visible())
        await S.screenshot(path=f'{OUT}/4_student_warn.png')
        await T.goto(B + mon); await T.wait_for_timeout(2500)
        await T.screenshot(path=f'{OUT}/5_teacher_monitor.png', full_page=True)
        print('monitor cards:', await T.locator('.moncard').count(), '|', (await T.locator('.moncard').first.inner_text()).replace('\n', ' '))
        for _ in range(2):
            await S.evaluate("Object.defineProperty(document,'hidden',{value:true,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))"); await S.wait_for_timeout(400)
            await S.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true}); document.dispatchEvent(new Event('visibilitychange'))"); await S.wait_for_timeout(400)
        await S.wait_for_timeout(3000)
        print('exam active after too many leaves:', await S.evaluate('EXAM.active'), '| screen says:', (await S.locator('#modal .mbody').inner_text())[:90].replace(chr(10),' ') if await S.locator('#modal').is_visible() else '')
        await S.screenshot(path=f'{OUT}/6_student_ended.png')
        await T.wait_for_timeout(5500); print('monitor now:', (await T.locator('.moncard').first.inner_text()).replace('\n', ' '))
        # feedback from the lab page
        F = await page(); await F.goto(B + '#lab'); await F.wait_for_timeout(1500)
        await F.click('#fbbtn'); await F.wait_for_selector('#fbform', timeout=20000)
        print('feedback screenshot attached:', await F.locator('.fbfig img').count())
        await F.screenshot(path=f'{OUT}/7_feedback.png')
        await F.fill('#fb_msg', 'Oscilloscope trigger is great; please add XY mode.'); await F.fill('#fb_email', 'x@y.test')
        await F.click('#fbform button[type=submit]'); await F.wait_for_timeout(1500)
        print('feedback result:', (await F.locator('#modal .mbody').inner_text()).split(chr(10))[0]); await F.evaluate("document.getElementById('modal').hidden=true")
        # forgot password page
        await F.goto(B + '#login'); await F.wait_for_timeout(500); await F.click('a[href="#forgot"]'); await F.wait_for_timeout(500)
        await F.fill('#fg_email', f'uis{u}@st.test'); await F.click('#fgform button'); await F.wait_for_timeout(1200)
        print('forgot message:', await F.locator('#fgmsg').inner_text())
        await br.close()
    errs[:] = [e for e in errs if 'fonts.googleapis' not in e and 'cssRules' not in e and 'remote css' not in e and 'remote stylesheet' not in e]
    print('\nerrors:', len(errs)); [print(' ', e[:200]) for e in errs[:15]]
    if errs: sys.exit(1)
asyncio.run(main())
