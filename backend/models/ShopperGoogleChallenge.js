const mongoose=require('mongoose');
// Short-lived one-use state receipt; contains no Google claims, token or validation secret.
const schema=new mongoose.Schema({_id:String,expiresAt:{type:Date,required:true}},{versionKey:false});
schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports=mongoose.model('ShopperGoogleChallenge',schema);
