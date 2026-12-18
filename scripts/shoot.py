# Screenshots for checks: python shoot.py <url> <outprefix> [selectors...]
import asyncio, sys
from playwright.async_api import async_playwright
url, out = sys.argv[1], sys.argv[2]; sels = sys.argv[3:] or []
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        for w, mob in ((390, True), (1280, False)):
            pg = await b.new_page(viewport={"width": w, "height": 844 if mob else 860}, device_scale_factor=2 if mob else 1, is_mobile=mob, has_touch=mob)
            await pg.goto(url, wait_until="load", timeout=60000); await pg.wait_for_timeout(1800)
            await pg.add_style_tag(content=".bar{display:none!important}")
            await pg.screenshot(path=f"{out}-{w}-top.png")
            for s in sels:
                try:
                    el = pg.locator(s).first; await el.scroll_into_view_if_needed(); await pg.wait_for_timeout(700)
                    await el.screenshot(path=f"{out}-{w}-{s.strip('.#').replace(' ','_')}.png")
                except Exception as e: print("fail", s, e)
            await pg.close()
        await b.close()
asyncio.run(main())
