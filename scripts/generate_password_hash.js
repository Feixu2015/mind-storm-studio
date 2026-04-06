const bcrypt = require('bcrypt');

// 生成密码 Mind@2026 的哈希值
const saltRounds = 10;
const password = 'Mind@2026';

bcrypt.hash(password, saltRounds, (err, hash) => {
  if (err) {
    console.error('Error hashing password:', err);
    return;
  }
  
  console.log(`Plain password: ${password}`);
  console.log(`Hashed password: ${hash}`);
});