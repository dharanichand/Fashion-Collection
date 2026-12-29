const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: function () {
      return this.authProvider !== 'google';
    },
    minlength: 8,
    select: false
  },
  phone: {
    type: String,
    trim: true
  },
  avatar: String,
  googleId: {
    type: String,
    sparse: true, unique: true
  },
  emailVerifiedAt: Date,
  authProvider: {
    type: String,
    enum: ['local', 'google'],
    default: 'local'
  },
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  wishlist: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }],
  // Only the isolated shopper account uses these digests; never persist a raw recovery code or Google claims.
  shopperRecoveryDigest: {type:String,select:false},
  shopperGoogleDigest: {type:String,select:false},
  demoExpiresAt: Date,
  tokenVersion:{type:Number,default:0,select:true},
  createdAt: {
    type: Date,
    default: Date.now
  }
});


userSchema.index({ demoExpiresAt: 1 }, { expireAfterSeconds: 0 });
userSchema.index({shopperGoogleDigest:1},{unique:true,sparse:true});

userSchema.pre('save', async function() {
  if (!this.isModified('password') || !this.password) return;
  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return await bcrypt.compare(candidatePassword, this.password);
};

module.exports = mongoose.model('User', userSchema);
