const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../../database/models');
const { Op } = require('sequelize');

const JWT_SECRET = process.env.JWT_SECRET || 'ev_super_app_jwt_secret_key_2026';

// Step 1: Health check / Token validity check
exports.health = async (req, res) => {
  const userId = req.headers['x-user-id'];
  if (userId) {
    try {
      const user = await User.findByPk(userId, { attributes: ['id', 'name', 'email', 'phone', 'role', 'walletBalance'] });
      if (!user) return res.status(404).json({ error: 'User not found' });
      return res.status(200).json({ status: 'ok', message: 'Token is valid', user });
    } catch (error) {
      return res.status(500).json({ error: error.message });
    }
  }
  return res.status(200).json({ status: 'ok', message: 'Auth Service is healthy' });
};

// Step 2: Register/Signup
exports.register = async (req, res) => {
  const { name, email, phone, password } = req.body;
  if (!name || !email || !phone || !password) {
    return res.status(400).json({ error: 'All fields are required (name, email, phone, password).' });
  }

  try {
    // Check if user already exists
    const existingUser = await User.findOne({
      where: {
        [Op.or]: [{ email }, { phone }]
      }
    });

    if (existingUser) {
      return res.status(409).json({ error: 'User with this email or phone number already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      name,
      email,
      phone,
      passwordHash,
      walletBalance: 200.00 // Give new users 200 Rs signup bonus!
    });

    return res.status(201).json({
      message: 'Signup successful! Please proceed to login.',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Step 2: Login (Generates OTP)
exports.login = async (req, res) => {
  const { loginId, password } = req.body; // loginId can be email or phone
  if (!loginId || !password) {
    return res.status(400).json({ error: 'Login ID (email/phone) and password are required.' });
  }

  try {
    const user = await User.findOne({
      where: {
        [Op.or]: [{ email: loginId }, { phone: loginId }]
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email/phone or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email/phone or password.' });
    }

    // Generate 6-digit OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const otpExpiry = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes validity

    user.otp = otp;
    user.otpExpiry = otpExpiry;
    await user.save();

    console.log(`[OTP Mock Service] Sending OTP ${otp} to ${user.phone}`);

    return res.status(200).json({
      message: 'OTP sent successfully to your registered mobile number.',
      phone: user.phone,
      devNote: `For testing/development, use OTP: ${otp}`
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Step 3: OTP Verification
exports.verifyOtp = async (req, res) => {
  const { phone, otp } = req.body;
  if (!phone || !otp) {
    return res.status(400).json({ error: 'Phone number and OTP are required.' });
  }

  try {
    const user = await User.findOne({ where: { phone } });
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (!user.otp || user.otp !== otp) {
      return res.status(400).json({ error: 'Invalid OTP entered.' });
    }

    if (new Date() > user.otpExpiry) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    // Clear OTP fields upon successful verification
    user.otp = null;
    user.otpExpiry = null;
    await user.save();

    // Create JWT Token
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      JWT_SECRET,
      { expiresIn: '7d' }
    );

    return res.status(200).json({
      message: 'OTP verified successfully!',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        walletBalance: user.walletBalance
      }
    });
  } catch (error) {
    console.error('OTP verify error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Step 4 & 8: Profile retrieval
exports.getProfile = async (req, res) => {
  const userId = req.headers['x-user-id']; // injected by API gateway
  try {
    const user = await User.findByPk(userId, {
      attributes: { exclude: ['passwordHash', 'otp', 'otpExpiry'] }
    });
    if (!user) {
      return res.status(404).json({ error: 'User profile not found.' });
    }
    return res.status(200).json(user);
  } catch (error) {
    console.error('Profile fetch error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

// Edit Profile
exports.updateProfile = async (req, res) => {
  const userId = req.headers['x-user-id'];
  const { name, email } = req.body;

  try {
    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    if (name) user.name = name;
    if (email) user.email = email;

    await user.save();

    return res.status(200).json({
      message: 'Profile updated successfully!',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        walletBalance: user.walletBalance
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
