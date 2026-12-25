const mongoose=require('mongoose');
// Minimal verified event identifiers only. Raw payment payloads and PII are not stored.
const schema=new mongoose.Schema({
 key:{type:String,required:true,unique:true},
 type:{type:String,required:true,enum:['payment.captured','order.paid','refund.processed']},
 orderId:String,
 paymentId:String,
 refundId:String,
 status:{type:String,enum:['pending','processing','done','manual_review'],default:'pending'},
 attempts:{type:Number,default:0},
 nextAt:{type:Date,default:Date.now},
 leaseUntil:Date,
 lastReason:{type:String,maxlength:80}
},{timestamps:true});
schema.index({status:1,nextAt:1});
schema.index({status:1,leaseUntil:1});
module.exports=mongoose.model('PaymentEvent',schema);
