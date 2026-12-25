const mongoose=require('mongoose');
// Append-only inventory movement history. No update/delete route.
const schema=new mongoose.Schema({
 product:{type:mongoose.Schema.Types.ObjectId,ref:'Product',required:true,index:true},
 actor:{type:mongoose.Schema.Types.ObjectId,ref:'User'},
 delta:{type:Number,required:true,validate:Number.isInteger},
 reason:{type:String,required:true,maxlength:80},
 reference:{type:String,maxlength:120},
},{timestamps:{createdAt:true,updatedAt:false}});
schema.index({product:1,createdAt:-1,_id:-1});
module.exports=mongoose.model('StockMovement',schema);
