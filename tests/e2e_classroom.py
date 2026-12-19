import asyncio, json, re, sys, time
U=str(int(time.time()))
from playwright.async_api import async_playwright
B=(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8099/').rstrip('/')+'/'
async def main():
    async with async_playwright() as p:
        br = await p.chromium.launch(executable_path=__import__('os').environ.get('CHROME', '/usr/bin/google-chrome'))
        errs=[]
        async def newpage():
            ctx = await br.new_context(viewport={'width':1440,'height':900})
            pg = await ctx.new_page()
            pg.on('pageerror', lambda e: errs.append('PAGEERROR '+str(e)))
            pg.on('console', lambda m: errs.append('console '+m.text) if m.type=='error' else None)
            return pg
        T = await newpage()
        await T.goto(B+'#register'); await T.wait_for_timeout(800)
        await T.fill('#a_name','Dr. Karim'); await T.fill('#a_email',f'karim{U}@uni.edu'); await T.fill('#a_pass','teach1234')
        await T.check('input[name=a_role][value=teacher]'); await T.fill('#a_inst','BUET'); await T.check('#a_consent')
        await T.click('#authform button[type=submit]'); await T.wait_for_timeout(800)
        print('teacher at', T.url)
        await T.fill('#c_name','EEE 2104 Electronics Lab'); await T.fill('#c_sec','A'); await T.click('#newclass button'); await T.wait_for_timeout(800)
        print('class page', T.url); T_class = T.url.split('#class-')[1]
        link = await T.input_value('.joinbox input')
        print('join link', link)
        # practice e3, exam e6, robot task
        async def asg(title, exp, mode):
            await T.fill('#as_title', title); await T.select_option('#as_exp', exp); await T.select_option('#as_mode', mode); await T.click('#newasg button[type=submit]'); await T.wait_for_timeout(600)
        await asg('Lab 3: Half-wave rectifier','e3','practice')
        await asg('Quiz: Inverting amplifier','e6','exam')
        await asg('Line follower lap','robot','practice')
        await T.screenshot(path='/tmp/e_class.png', full_page=True)
        ids = await T.evaluate("[...document.querySelectorAll('a[href^=\"#grades-\"]')].map(a=>+a.getAttribute('href').split('-')[1])")
        print('assignment ids', ids)
        # students
        S=[]
        for i,(nm,em,sid) in enumerate([('Rahim Uddin',f'rahim{U}@st.edu','2021-1-60-001'),('Fatema Akter',f'fatema{U}@st.edu','2021-1-60-002')]):
            s = await newpage()
            await s.goto(link); await s.wait_for_timeout(800)
            await s.click('#jr'); await s.wait_for_timeout(300)
            await s.fill('#a_name',nm); await s.fill('#a_email',em); await s.fill('#a_pass','stud12345'); await s.fill('#a_sno',sid); await s.check('#a_consent')
            await s.click('#authform button[type=submit]'); await s.wait_for_timeout(1200)
            print('student', nm, 'at', s.url)
            S.append(s)
        s = S[0]
        await s.screenshot(path='/tmp/e_student_class.png', full_page=True)
        # practice assignment (newest first: robot, e6, e3) -> ids order desc
        e3, e6, rb = ids[2], ids[1], ids[0]
        await s.goto(B+f'#asg-{e3}'); await s.wait_for_timeout(1500)
        await s.evaluate("App.setRunning(true)"); await s.wait_for_timeout(2500)
        a = json.loads(await s.evaluate("JSON.stringify(SCOPE.S.last.a)"))
        await s.fill('#v_Vp', f"{a['max']*1.0:.2f}"); await s.fill('#v_Vdc', f"{a['max']:.2f}")  # second one wrong on purpose
        await s.click('#expcheck'); await s.wait_for_timeout(300)
        print('practice check:', (await s.locator('.dt').inner_text()).replace('\n',' | '))
        await s.fill('#v_Vdc', f"{a['avg']:.2f}"); await s.click('#expcheck'); await s.wait_for_timeout(200)
        await s.click('#expfinal'); await s.wait_for_timeout(800)
        print('toast', await s.locator('#toast').inner_text())
        await s.screenshot(path='/tmp/e_practice.png')
        # exam
        await s.goto(B+f'#asg-{e6}'); await s.wait_for_timeout(1500)
        print('exam start screen:', await s.locator('#xgo').count()); await s.click('#xgo'); await s.wait_for_timeout(1200)
        print('exam: check button?', await s.locator('#expcheck').count(), 'steps?', await s.locator('.steps').count(), 'diagbtn visible', await s.locator('#diagbtn').is_visible(), 'examnote', await s.locator('.examnote').count())
        await s.evaluate("App.setRunning(true)"); await s.wait_for_timeout(2000)
        a = json.loads(await s.evaluate("JSON.stringify(SCOPE.S.last.a)"))
        await s.fill('#v_Vopp', f"{a['pp']:.3f}"); await s.fill('#v_Av', '3')
        await s.evaluate("LOG.onHidden(); LOG.onHidden();")  # simulate two tab switches
        await s.click('#expfinal'); await s.wait_for_timeout(300); await s.click('#cyes'); await s.wait_for_timeout(800)
        await s.screenshot(path='/tmp/e_exam.png')
        print('exam inputs disabled after submit', await s.locator('#v_Vopp').is_disabled())
        # robot task
        await s.goto(B+f'#asg-{rb}'); await s.wait_for_timeout(800)
        await s.select_option('#rex','line'); await s.click('#rrun'); await s.wait_for_timeout(4000); await s.click('#rrun')
        await s.click('#rsubmit'); await s.wait_for_timeout(800)
        await s.screenshot(path='/tmp/e_robot.png')
        # second student copies Rahim's practice numbers
        s2 = S[1]; await s2.goto(B+f'#asg-{e3}'); await s2.wait_for_timeout(1500)
        vals = await s.evaluate("fetch('api/?a=assignment&id=%d').then(r=>r.json()).then(j=>j.mine.values_json)" % e3)
        v = json.loads(vals)
        await s2.fill('#v_Vp', v['Vp']); await s2.fill('#v_Vdc', v['Vdc']); await s2.click('#expfinal'); await s2.wait_for_timeout(800)
        # save a project
        await s2.goto(B+'#electronics'); await s2.wait_for_timeout(500); await s2.click('#savebtn'); await s2.fill('#p_title','My bridge'); await s2.click('#psave button[type=submit]'); await s2.wait_for_timeout(500)
        await S[0].evaluate("LOG.flush()"); await s2.evaluate("LOG.flush()"); await S[0].wait_for_timeout(800)
        # teacher grade sheets
        for aid in (e3, e6, rb):
            await T.goto(B+f'#grades-{aid}'); await T.wait_for_timeout(1800)
            print(f'grades {aid}:', (await T.locator('table.grades tbody').inner_text()).replace('\n',' | ').replace('\t',' ')[:400])
        await T.goto(B+f'#grades-{e3}'); await T.wait_for_timeout(1500)
        await T.locator('tr[data-u] .fb').first.fill('Good work'); await T.click('#gsave'); await T.wait_for_timeout(600)
        await T.screenshot(path='/tmp/e_grades.png', full_page=True)
        # student sees score
        await S[0].goto(B+'#class-'+T_class); await S[0].wait_for_timeout(1000)
        print('student view:', (await S[0].locator('.alist').inner_text()).replace('\n',' | ')[:300])
        await S[0].screenshot(path='/tmp/e_student_after.png', full_page=True)
        # English UI + home
        await T.click('#langbtn'); await T.goto(B+'#classroom'); await T.wait_for_timeout(800); await T.screenshot(path='/tmp/e_home_en.png', full_page=True)
        errs[:] = [e for e in errs if 'googleapis' not in e]
        print('page errors:', len(errs)); print('\n'.join(errs[:15]))
        if errs: sys.exit(1)
        await br.close()
asyncio.run(main())
