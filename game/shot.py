"""Headless test harness: python3 shot.py <url> <steps-file> [wait-ms]
Steps file: one command per line: wait:MS | shot:PATH | down:KEY | up:KEY | press:KEY | click:XxY | mouse:DXxDY |
mdown:left|right | mup:left|right | eval:JS (single line) | evalfile:PATH (multi-line JS)"""
import sys, asyncio
from playwright.async_api import async_playwright

async def main(url, steps_path, wait=6000, w=960, h=600):
    steps = [l.rstrip('\n') for l in open(steps_path) if l.strip() and not l.startswith('#')] if steps_path != '-' else []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--disable-gpu-sandbox'])
        pg = await b.new_page(viewport={'width': w, 'height': h}); logs = []
        pg.on('console', lambda m: logs.append(f'[{m.type}] {m.text}') if 'GPU stall' not in m.text else None); pg.on('pageerror', lambda e: logs.append(f'[pageerror] {e}'))
        await pg.add_init_script('window.__slow = true;'); await pg.goto(url); await pg.wait_for_timeout(wait)
        for k in steps:
            cmd, _, arg = k.partition(':')
            try:
                if cmd == 'wait': await pg.wait_for_timeout(int(arg))
                elif cmd == 'shot': await pg.screenshot(path=arg)
                elif cmd == 'down': await pg.keyboard.down(arg)
                elif cmd == 'up': await pg.keyboard.up(arg)
                elif cmd == 'press': await pg.keyboard.press(arg)
                elif cmd == 'click': x, y = arg.split('x'); await pg.mouse.click(int(x), int(y))
                elif cmd == 'clicksel': await pg.click(arg)
                elif cmd == 'mouse': dx, dy = arg.split('x'); await pg.mouse.move(480 + int(dx), 300 + int(dy), steps=4)
                elif cmd == 'mdown': await pg.mouse.down(button=arg)
                elif cmd == 'mup': await pg.mouse.up(button=arg)
                elif cmd == 'eval': logs.append('eval -> ' + str(await pg.evaluate(arg)))
                elif cmd == 'evalfile': logs.append('eval -> ' + str(await pg.evaluate(open(arg).read())))
            except Exception as e: logs.append(f'{cmd} FAILED: {str(e)[:300]}')
        fr = await pg.evaluate('window.__frames || 0'); print('frames', fr); print('\n'.join(logs[:60])); await b.close()

if __name__ == '__main__':
    a = sys.argv; asyncio.run(main(a[1], a[2] if len(a) > 2 else '-', int(a[3]) if len(a) > 3 else 6000))
