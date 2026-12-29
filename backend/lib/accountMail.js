const crypto=require('node:crypto');
const {config}=require('../config/env');
const makeCode=()=>crypto.randomBytes(32).toString('base64url');
const digest=code=>crypto.createHash('sha256').update(code,'utf8').digest('hex');
const eligible=()=>!config.portfolioDemo&&config.isProd&&config.accountMailEnabled;
// The provider receives only transactional account codes, no unrelated user data.
// A successful API response means accepted for delivery, not delivered.
async function sendCode({email,code,purpose}) {
  if(!eligible())throw new Error('Account mail is not enabled');
  const res=await fetch('https://api.brevo.com/v3/smtp/email',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
    headers:{'Content-Type':'application/json','Accept':'application/json','api-key':config.accountMail.apiKey},
    body:JSON.stringify({sender:{email:config.accountMail.from,name:config.store.name},
      to:[{email}],subject:purpose==='register'?'Fashion Collections email verification':'Fashion Collections password reset',
      textContent:'Your one-time account code is: '+code+'\nEnter this code only on the Fashion Collections site. It expires in 15 minutes. If you did not request it, ignore this email.'})
  });
  if(!res.ok)throw new Error('Account mail not accepted');
  const data=await res.json();
  if(typeof data.messageId!=='string'||!data.messageId)throw new Error('Account mail acceptance unknown');
}
module.exports={makeCode,digest,eligible,sendCode};
