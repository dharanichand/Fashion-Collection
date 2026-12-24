from pathlib import Path
import os, re
from urllib.parse import urlparse
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect

expect.set_options(timeout=20000)

url = os.environ.get('FASHION_TEST_URL', 'http://127.0.0.1:5180')
out = Path(os.environ.get('FASHION_SCREENSHOTS', 'integration/screenshots')).absolute()
out.mkdir(parents=True, exist_ok=True)
hostname = urlparse(url).hostname

def isolate(context):
    context.route('**/*', lambda r: r.continue_() if urlparse(r.request.url).hostname == hostname else r.abort())

def no_overflow(page):
    d = page.evaluate('({w:document.documentElement.clientWidth,sw:document.documentElement.scrollWidth})')
    assert d['sw'] <= d['w'] + 1, d

def print_pass(name):
    print('PASS:', name, flush=True)

def successful(resp):
    assert resp.ok, (resp.url, resp.status, resp.text()[:240])
    return resp.json()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('FASHION_CHROMIUM_PATH') or None, headless=True, args=['--disable-dev-shm-usage'])
    desk = browser.new_context(viewport={'width':1440,'height':1000}, reduced_motion='reduce')
    isolate(desk)
    page = desk.new_page()
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url, wait_until='domcontentloaded')
    expect(page.get_by_role('heading', name=re.compile('Jewellery for your best days',re.I))).to_be_visible()
    page.evaluate('document.fonts.ready')
    no_overflow(page)
    hero=page.locator('.atelier-hero-art img')
    expect(hero).to_be_visible()
    page.wait_for_function("() => { const img = document.querySelector('.atelier-hero-art img'); return img?.complete && img.naturalWidth > 0; }")
    page.screenshot(path=out/'home-desktop.png', animations='disabled')
    print_pass('desktop home renders without horizontal overflow')

    explore = page.get_by_role('link',name=re.compile('Explore the collection',re.I)).first
    explore.focus()
    explore.press('Enter')
    expect(page).to_have_url(re.compile('/shop'))
    expect(page.get_by_role('heading',name=re.compile('The collection',re.I)).first).to_be_visible()
    first_product = page.locator('a[href^="/product/"]').first
    expect(first_product).to_be_visible()
    first_url = first_product.get_attribute('href')
    page.screenshot(path=out/'collection-desktop.png', animations='disabled')
    next_button = page.get_by_role('button',name='Next page')
    if not next_button.count():
        next_button = page.get_by_role('link',name='Next page')
    with page.expect_response(lambda r: '/api/products?' in r.url and 'cursor=' in r.url) as second:
        next_button.click()
    assert successful(second.value)['pagination']['mode']=='cursor'
    expect(page.locator('a[href^="/product/"]').first).not_to_have_attribute('href', first_url)
    assert 1 <= len(set(page.locator('a[href^="/product/"]').evaluate_all('(all)=>all.map(a=>a.getAttribute("href"))'))) <= 24
    previous_button = page.get_by_role('button',name='Previous page')
    if not previous_button.count(): previous_button = page.get_by_role('link',name='Previous page')
    previous_button.click()
    expect(page.locator('a[href^="/product/"]').first).to_have_attribute('href',first_url)
    print_pass('keyboard navigation and bounded next/previous cursor pages')

    search = page.get_by_role('searchbox',name=re.compile('Search jewellery',re.I))
    if not search.count(): search = page.get_by_role('textbox',name=re.compile('Search jewellery',re.I))
    with page.expect_response(lambda r: '/api/products?' in r.url and 'search=DEMO-0' in r.url) as result:
        search.fill('DEMO-0')
        search.press('Enter')
    records=successful(result.value)['products']
    assert len(records)==1 and records[0]['sku']=='DEMO-0', records[:1]
    expect(page.locator('a[href^="/product/"]').first).to_be_visible()
    print_pass('indexed SKU lookup')
    
    phone = browser.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True, reduced_motion='reduce')
    isolate(phone)
    mobile=phone.new_page()
    mobile.goto(url,wait_until='domcontentloaded')
    expect(mobile.get_by_role('heading',name=re.compile('Jewellery for your best days',re.I))).to_be_visible()
    mobile.evaluate('document.fonts.ready')
    no_overflow(mobile)
    mobile.screenshot(path=out/'home-mobile.png',animations='disabled')
    mobile.goto(url+'/shop',wait_until='domcontentloaded')
    expect(mobile.locator('a[href^="/product/"]').first).to_be_visible()
    no_overflow(mobile)
    mobile.screenshot(path=out/'collection-mobile.png',animations='disabled')
    mobile.locator('summary').filter(has_text='Filters').first.click()
    expect(mobile.get_by_text('Minimum price (₹)',exact=True)).to_be_visible()
    mobile.locator('summary').filter(has_text='Filters').first.click()
    assert not errors, errors
    print_pass('mobile home/catalogue, filter panel, and no browser exceptions')

    if os.environ.get('FASHION_UI_ONLY') != '1':
        p=records[0]
        page.goto(url+'/product/'+p['_id'])
        expect(page.get_by_role('heading',name=p['name'], exact=True)).to_be_visible()
        page.screenshot(path=out/'product-desktop.png',animations='disabled')
        page.get_by_role('button',name=re.compile('Add to Cart',re.I)).first.click()
        go=page.get_by_role('button',name=re.compile('Proceed to Checkout',re.I))
        if not go.is_visible(): page.get_by_role('button',name='Cart',exact=True).click()
        go.click()
        expect(page).to_have_url(re.compile('/auth'))
        page.get_by_role('button',name='Create Account',exact=True).first.click()
        form=page.locator('form').filter(has=page.locator('input[type=email]'))
        form.locator('input[type="text"]').first.fill('Portfolio Test Shopper')
        form.locator('input[type="email"]').fill('shopper-'+uuid4().hex[:10]+'@example.test')
        form.locator('input[type="password"]').fill('LocalTestShopper42!')
        form.locator('button[type="submit"]').click()
        expect(page).to_have_url(re.compile('/checkout'))
        page.locator('[autocomplete="name"]').fill('Portfolio Test Shopper')
        page.locator('[autocomplete="tel"]').fill('9000000000')
        page.locator('[autocomplete="street-address"]').fill('123 Example Test Street')
        page.locator('[autocomplete="address-level2"]').fill('Tenali')
        page.locator('[autocomplete="postal-code"]').fill('522201')
        with page.expect_response(lambda r:r.request.method=='POST' and r.url.endswith('/api/orders/checkout')) as order_resp:
            page.get_by_role('button',name=re.compile('Place Order',re.I)).click()
        order=successful(order_resp.value)['order']
        expect(page).to_have_url(re.compile('/order-success/'))
        assert order['paymentMethod']=='cod'
        page.goto(url+'/orders')
        expect(page.get_by_text(order['orderNumber'],exact=True)).to_be_visible()
        print_pass('real local sign-up, cart, COD checkout, and persisted order history')

        owner=browser.new_context(viewport={'width':1440,'height':1000}, reduced_motion='reduce')
        isolate(owner)
        admin=owner.new_page()
        admin.goto(url+'/auth')
        admin.locator('form input[type="email"]').fill('owner@example.test')
        admin.locator('form input[type="password"]').fill('DemoOwnerOnly42!')
        admin.locator('form').filter(has=admin.locator('input[type=email]')).locator('button[type=submit]').click()
        expect(admin).not_to_have_url(re.compile('/auth'))
        admin.goto(url+'/admin/orders')
        expect(admin.get_by_text(order['orderNumber'],exact=True).first).to_be_visible()
        print_pass('separate demo admin sees the checkout order')

    browser.close()
