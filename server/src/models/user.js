import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    // Left out of every query unless it is asked for: .select('+passwordHash')
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin'], default: 'user' },
    twoFactorEnabled: { type: Boolean, default: false },
    twoFactor: {
      type: new mongoose.Schema(
        {
          secret: String, // encrypted
          lastStep: Number, // the 30-second step of the last code used
          recoveryCodes: [String], // hashed, removed once used
        },
        { _id: false },
      ),
      select: false,
    },
  },
  {
    timestamps: true,
    // What res.json() and the logger see. It lists the public fields, so a
    // field added later stays private until someone adds it here.
    toJSON: {
      transform: ({ id, email, role, twoFactorEnabled, createdAt }) => ({
        id,
        email,
        role,
        twoFactorEnabled,
        createdAt,
      }),
    },
  },
);

export const User = mongoose.model('User', userSchema);
