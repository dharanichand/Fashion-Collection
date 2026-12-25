const crypto=require('node:crypto');
const Order=require('../models/Order');
const PaymentEvent=require('../models/PaymentEvent');
const {finalizePaidOrder}=require('./orders');
const {getRazorpay,withProviderDeadline}=require('./razorpay');
const id=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,128}$/.test(v)?v:undefined;
function extract(event,raw){
 const type=event?.event;
 if(!['payment.captured','order.paid','refund.processed'].includes(type))return null;
 const payment=event.payload?.payment?.entity,refund=event.payload?.refund?.entity;
 const orderId=id(payment?.order_id||event.payload?.order?.entity?.id);
 const paymentId=id(payment?.id||refund?.payment_id),refundId=id(refund?.id);
 const incomplete=(type==='refund.processed'&&(!paymentId||!refundId))||(type!=='refund.processed'&&(!orderId||!paymentId));
 return {key:crypto.createHash('sha256').update(raw).digest('hex'),type,orderId,paymentId,refundId,...(incomplete?{status:'manual_review',lastReason:'missing verified event identifiers'}:{})};
}
async function persist(data){
 try{return await PaymentEvent.findOneAndUpdate({key:data.key},{$setOnInsert:data},{upsert:true,new:true,setDefaultsOnInsert:true})}
 catch(e){if(e.code!==11000)throw e;return PaymentEvent.findOne({key:data.key})}
}
async function processEvent(event,{provider=getRazorpay(),now=new Date()}={}){
 if(!provider)return false;
 const claim=await PaymentEvent.findOneAndUpdate({_id:event._id,attempts:{$lt:12},$or:[{status:'pending',nextAt:{$lte:now}},{status:'processing',leaseUntil:{$lte:now}}]},
  {$set:{status:'processing',leaseUntil:new Date(+now+120000)},$inc:{attempts:1}},{new:true});
 if(!claim)return false;
 let done=false,reason='unmatched order';
 try{
  if(claim.type==='refund.processed'){
   const order=await Order.findOne({'paymentInfo.razorpayPaymentId':claim.paymentId});
   if(order){
    if(order.paymentInfo.status==='refunded'&&order.paymentInfo.refundId===claim.refundId)done=true;
    else if(order.paymentInfo.status==='refund_pending'){
     const r=await withProviderDeadline(()=>provider.refunds.fetch(claim.refundId,{payment_id:claim.paymentId}));
     const recorded=order.paymentInfo.refundId;
     if(r.id===claim.refundId&&r.payment_id===claim.paymentId&&r.status==='processed'&&r.currency==='INR'&&r.amount===Math.round(order.totalAmount*100)
       &&(recorded===r.id||(!recorded&&(r.receipt===order.orderNumber||r.notes?.order===order.orderNumber)))){
      const updated=await Order.updateOne({_id:order._id,'paymentInfo.status':'refund_pending',
        $or:[{'paymentInfo.refundId':r.id},{'paymentInfo.refundId':{$exists:false}}]},
        {$set:{'paymentInfo.status':'refunded','paymentInfo.refundId':r.id}});
      done=updated.modifiedCount===1||Boolean(await Order.exists({_id:order._id,'paymentInfo.status':'refunded','paymentInfo.refundId':r.id}));
     }else reason='refund requires manual verification';
    }else reason='refund status does not match local order';
   }
  }else{
   const order=await Order.findOne({'paymentInfo.razorpayOrderId':claim.orderId});
   if(order){await finalizePaidOrder(order,{paymentId:claim.paymentId,provider});done=true}
  }
 }catch{reason='provider or local verification failed'}
 // Reclaimed expired leases cannot overwrite the state of a more recent worker.
 const status=done?'done':claim.attempts>=12?'manual_review':'pending';
 await PaymentEvent.updateOne({_id:claim._id,status:'processing',attempts:claim.attempts},
  {$set:{status,nextAt:new Date(+now+Math.min(3600000,30000*2**Math.min(claim.attempts,7))),lastReason:done?'verified':reason},$unset:{leaseUntil:1}});
 return done;
}
async function reconcile({provider=getRazorpay(),now=new Date()}={}){
 if(!provider)return;
 // A crashed last attempt is visible for manual reconciliation, not retried forever.
 await PaymentEvent.updateMany({status:'processing',leaseUntil:{$lte:now},attempts:{$gte:12}},{$set:{status:'manual_review',lastReason:'lease exhausted'},$unset:{leaseUntil:1}});
 const rows=await PaymentEvent.find({attempts:{$lt:12},$or:[{status:'pending',nextAt:{$lte:now}},{status:'processing',leaseUntil:{$lte:now}}]}).sort({nextAt:1}).limit(20);
 for(const event of rows)await processEvent(event,{provider,now:new Date(Math.max(+now,Date.now()))});
}
module.exports={extract,persist,processEvent,reconcile};
