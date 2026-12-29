"""Functional and responsive browser regression for the public portfolio only."""
import os, re
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
URL = os.environ.get("FASHION_TEST_URL", "http://127.0.0.1:5182").rstrip("/")
HOST = urlparse(URL).hostname
OUT = Path(os.environ.get("FASHION_SCREENSHOTS", "docs/previews")).absolute()
OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=30000)
def no_overflow(page):
    d = page.evaluate("({w:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth})")
    assert d["sw"] <= d["w"]+1, d
def ready_images(page):
    failures = page.locator("img").evaluate_all("(images)=>images.filter(i => i.complete && i.naturalWidth === 0).map(i=>i.getAttribute('src'))")
    assert not failures, failures
def scope(ctx):
    ctx.route("**/*", lambda route: route.continue_() if urlparse(route.request.url).hostname == HOST else route.abort())
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("FASHION_CHROMIUM_PATH") or None, headless=True, args=["--disable-dev-shm-usage"])
    for width,height,name in [(1440,1000,"Desktop"), (390,844,"Mobile"),(320,720,"Narrow")]:
        ctx = browser.new_context(viewport={"width":width,"height":height},device_scale_factor=1,reduced_motion="reduce",is_mobile=width<500,has_touch=width<500)
        scope(ctx)
        page = ctx.new_page()
        errors = []
        page.on("pageerror",lambda err: errors.append(str(err)))
        page.goto(URL,wait_until="domcontentloaded",timeout=120000)
        config=page.request.get(URL+"/api/config").json()
        assert config["portfolioDemo"],"Not portfolio mode; stop"
        expect(page.get_by_role("heading",name="Jewellery for your best days.")).to_be_visible()
        assert page.locator(".portfolio-banner").count() == 0
        page.wait_for_function("() => document.querySelector('.atelier-hero-art img')?.naturalWidth>0")
        page.evaluate("document.fonts.ready")
        no_overflow(page); ready_images(page)
        if name != "Narrow": page.screenshot(path=OUT/f"Portfolio-{name}-Home.png",animations="disabled")
        page.get_by_role("link",name="Explore the collection").click()
        expect(page.get_by_text("Showing 24 pieces",exact=True)).to_be_visible()
        no_overflow(page)
        first = page.locator(".atelier-card img").first
        first.scroll_into_view_if_needed()
        page.wait_for_function("() => document.querySelector('.atelier-card img')?.naturalWidth>0")
        ready_images(page)
        if name != "Narrow": page.screenshot(path=OUT/f"Portfolio-{name}-Catalogue.png",animations="disabled")
        page.get_by_role("button",name="Next page").click()
        expect(page.get_by_text("Showing 14 pieces",exact=True)).to_be_visible()
        page.get_by_role("button",name="Previous page").click()
        expect(page.get_by_text("Showing 24 pieces",exact=True)).to_be_visible()
        page.get_by_role("searchbox",name="Search jewellery").fill("MS-001")
        page.get_by_role("searchbox",name="Search jewellery").press("Enter")
        expect(page.get_by_role("link",name="Noor Black Bead Mangalsutra",exact=True)).to_be_visible()
        page.get_by_role("link",name="Noor Black Bead Mangalsutra",exact=True).click()
        expect(page.get_by_role("heading",name="Noor Black Bead Mangalsutra")).to_be_visible()
        no_overflow(page); ready_images(page)
        if name != "Narrow": page.screenshot(path=OUT/f"Portfolio-{name}-Product.png",animations="disabled")
        if name == "Mobile":
            page.get_by_role("button",name="Add to Cart",exact=True).click()
            page.get_by_role("button",name="Proceed to Checkout").click()
            expect(page.get_by_role("heading",name="Welcome back")).to_be_visible()
            expect(page.get_by_role("button",name="Create account",exact=True)).to_be_visible()
            assert not page.get_by_text("Checkout is simulated",exact=False).count()
            assert not page.locator("input[type=email]").count()
            page.get_by_role("button",name="Continue as guest").click()
            expect(page.get_by_role("heading",name="Review order",exact=True)).to_be_visible()
            assert not page.locator("input[autocomplete=tel]").count()
            no_overflow(page)
            page.screenshot(path=OUT/"Portfolio-Mobile-Checkout.png",animations="disabled")
            expect(page.get_by_text("Recording this order does not charge money or create a shipment.",exact=True)).to_be_visible()
            page.get_by_role("button",name="Preview order",exact=True).click(timeout=30000)
            expect(page.get_by_role("heading",name="Order preview saved")).to_be_visible()
            page.get_by_role("link",name="View my orders").click()
            expect(page.get_by_role("heading",name="My Orders")).to_be_visible()
            page.once("dialog",lambda dialog: dialog.accept())
            page.get_by_role("button",name="Cancel order").click()
            expect(page.get_by_text("Cancelled",exact=True)).to_be_visible()
            no_overflow(page)
        if name == "Desktop":
            page.goto(URL+'/auth')
            expect(page.get_by_role("heading",name="Welcome back")).to_be_visible()
            page.get_by_role("button",name="Create account",exact=True).click()
            expect(page.get_by_role("heading",name="Create your account")).to_be_visible()
            assert not page.locator("input[type=email], input[type=tel]").count()
            import uuid
            password="FreshBrowserFixture-"+str(uuid.uuid4())
            page.locator("#shopper-password").fill(password)
            page.locator("#shopper-confirmation").fill(password)
            page.get_by_role("button",name="Create account",exact=True).last.click()
            expect(page.get_by_role("heading",name="My account")).to_be_visible()
            handle=page.locator("#profile-shopper-id").input_value()
            assert re.fullmatch(r"shopper-[0-9a-f]{12}",handle)
            page.get_by_role("button",name="Account",exact=True).click()
            page.get_by_role("button",name="Sign Out",exact=True).click()
            page.goto(URL+'/auth')
            page.locator("#shopper-id").fill(handle)
            page.locator("#shopper-password").fill(password)
            page.get_by_role("button",name="Sign in",exact=True).last.click()
            page.wait_for_url("**/shop")
            no_overflow(page)
            print_pass = "registered shopper signup and returning sign-in"
            print("PASS", print_pass, flush=True)
        page.goto(URL+'/about')
        expect(page.get_by_role("heading", name="Fashion Collections Atelier")).to_be_visible()
        expect(page.get_by_text("Product imagery and inventory are illustrative.", exact=True)).to_be_visible()
        page.goto(URL+'/contact')
        expect(page.get_by_role("heading", name="Contact Us")).to_be_visible()
        for placeholder in ["Business email address to be added", "Business phone number to be added", "Business address to be added"]:
            expect(page.get_by_text(placeholder, exact=True)).to_be_visible()
        assert page.locator('a[href^="tel:"], a[href^="mailto:"], a[href*="github.com"]').count() == 0
        assert not errors, errors
        print("PASS",name,width,height,"home, catalogue, pagination, search, product, no overflow/browser exceptions"+(", guest checkout & cancellation" if name=="Mobile" else ""),flush=True)
        ctx.close()
    browser.close()
