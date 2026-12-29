const mongoose=require('mongoose');
const schema=new mongoose.Schema({
  email:{type:String,required:true},
  purpose:{type:String,enum:['register','reset'],required:true},
  digest:{type:String,required:true},
  userId:mongoose.Schema.Types.ObjectId,
  tokenVersion:Number,
  expiresAt:{type:Date,required:true},
  requestedAt:{type:Date,required:true}
});
schema.index({email:1,purpose:1},{unique:true});
schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports=mongoose.model('AccountMailChallenge',schema);
