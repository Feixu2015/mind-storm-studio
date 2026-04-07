import bcrypt from 'bcrypt';

const password = 'Mind@2026';
const hash = '$2b$10$xUf4Gyi4fievqs9xgoo31.ASkRs3pxyLC8aNWg0FjQocjFuZlO4g2';

async function testPassword() {
  try {
    const isValid = await bcrypt.compare(password, hash);
    console.log('Password match:', isValid);
  } catch (error) {
    console.error('Error comparing passwords:', error);
  }
}

testPassword();