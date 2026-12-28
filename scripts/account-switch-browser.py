import os
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect
url=os.environ.get('FASHION_TEST_URL','http://127.0.0.1:5189').rstrip('/')
p=urlparse(url);assert p.scheme=='http' and p.hostname in ('127.0.0.1','localhost')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('FASHION_CHROMIUM_PATH') or '/usr/bin/chromium',headless=True,args=['--disable-dev-shm-usage'])
 context=browser.new_context()
 context.route('**/*',lambda r:r.continue_() if urlparse(r.request.url).hostname==p.hostname else r.abort())
 a=context.new_page();a.goto(url+'/auth');assert a.request.get(url+'/api/config').json()['portfolioDemo']
 a.get_by_role('button',name='Start guest shopping session').click()
 a.wait_for_function("()=>JSON.parse(sessionStorage.getItem('fc_user'))?.id")
 aid=a.evaluate("JSON.parse(sessionStorage.getItem('fc_user')).id")
 products=a.request.get(url+'/api/products?pagination=cursor&limit=24').json()['products']
 product=next(x for x in products if x['stock']>0)
 a.goto(url+'/product/'+product['_id']);a.get_by_role('button',name='Add to Cart',exact=True).click()
 a.wait_for_function("id=>JSON.parse(localStorage.getItem('fc_cart_'+id)||'[]').length>0",arg=aid)
 a.evaluate("sessionStorage.setItem('fc_checkout_attempt',JSON.stringify({user:JSON.parse(sessionStorage.getItem('fc_user')).id,key:'fictional-attempt'}))")
 b=context.new_page();b.goto(url+'/auth');b.get_by_role('button',name='Start guest shopping session').click()
 b.wait_for_function("old=>JSON.parse(sessionStorage.getItem('fc_user'))?.id&&JSON.parse(sessionStorage.getItem('fc_user')).id!==old",arg=aid)
 bid=b.evaluate("JSON.parse(sessionStorage.getItem('fc_user')).id");assert aid!=bid
 # The stale expected identity remains blocked even if the browser cookie changed.
 stale=a.evaluate("async old=>{const r=await fetch('/api/orders/checkout',{method:'POST',headers:{'Content-Type':'application/json','X-FC-Account':old},body:'{}'});return {status:r.status,json:await r.json()}}",aid)
 assert stale['status']==409 and stale['json']['code']=='ACCOUNT_CHANGED',stale
 a.bring_to_front()
 a.wait_for_function("next=>JSON.parse(sessionStorage.getItem('fc_user'))?.id===next",arg=bid)
 a.wait_for_function("()=>sessionStorage.getItem('fc_checkout_attempt')===null")
 assert a.evaluate("id=>JSON.parse(localStorage.getItem('fc_cart_'+id)||'[]').length",bid)==0
 assert a.evaluate("id=>JSON.parse(localStorage.getItem('fc_cart_'+id)||'[]').length",aid)>0
 assert a.evaluate("async id=>{const r=await fetch('/api/orders/mine',{headers:{'X-FC-Account':id}});return (await r.json()).orders.length}",bid)==0
 print('PASS real shared-cookie Chromium tabs: stale mutation blocked, account synchronized, stale checkout cleared, separate local carts preserved, no order submitted')
 context.close();browser.close()
