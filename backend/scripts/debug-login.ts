import '../src/config/env';
import bcrypt from 'bcryptjs';
import mysql from 'mysql2/promise';

async function main() {
  const EMAIL = process.argv[2] || 'admin@demo.fr';
  const PASSWORD = process.argv[3] || 'admin123';

  console.log('═══════════════════════════════════════════');
  console.log('🔍 DIAGNOSTIC LOGIN');
  console.log('═══════════════════════════════════════════');
  console.log('Email testé   :', JSON.stringify(EMAIL));
  console.log('Password testé:', JSON.stringify(PASSWORD));
  console.log('');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
  });

  // 1. Lister TOUS les utilisateurs (sans filtre)
  const [all]: any = await conn.query(
    'SELECT id, email, nom, role, actif, LENGTH(password_hash) AS hash_len, LEFT(password_hash, 10) AS hash_start FROM users'
  );
  console.log('📋 TOUS les utilisateurs en base :');
  console.table(all);
  console.log('');

  // 2. Chercher exactement l'email testé
  const [rows]: any = await conn.query(
    'SELECT * FROM users WHERE email = ? AND actif = 1',
    [EMAIL]
  );

  if (rows.length === 0) {
    console.log(`❌ AUCUN utilisateur avec email="${EMAIL}" ET actif=1`);
    console.log('   → Vérifie l\'orthographe exacte de l\'email');
    console.log('   → Vérifie que actif=1');
    await conn.end();
    return;
  }

  const user = rows[0];
  console.log('✅ Utilisateur trouvé :');
  console.log('   id           :', user.id);
  console.log('   email        :', JSON.stringify(user.email));
  console.log('   role         :', user.role);
  console.log('   actif        :', user.actif);
  console.log('   hash_len     :', user.password_hash?.length);
  console.log('   hash_start   :', user.password_hash?.substring(0, 15));
  console.log('   hash_complet :', user.password_hash);
  console.log('');

  // 3. Vérifier que le hash est un vrai bcrypt
  if (!user.password_hash?.startsWith('$2')) {
    console.log('❌ LE HASH N\'EST PAS UN BCRYPT VALIDE !');
    console.log('   Commence par "$2" attendu, trouvé :', user.password_hash?.substring(0, 3));
    console.log('   → Exécute le fix SQL ci-dessous');
    await conn.end();
    return;
  }

  if (user.password_hash.length !== 60) {
    console.log(`❌ Le hash fait ${user.password_hash.length} caractères au lieu de 60`);
    console.log('   → Le hash a été TRONQUÉ lors du copier-coller');
    await conn.end();
    return;
  }

  // 4. Tester la comparaison bcrypt
  const ok = await bcrypt.compare(PASSWORD, user.password_hash);
  console.log('🔐 bcrypt.compare(' + JSON.stringify(PASSWORD) + ', hash) =', ok);
  console.log('');

  if (ok) {
    console.log('✅✅✅ TOUT EST BON ! Le backend DOIT accepter ce login.');
    console.log('     → Si le navigateur refuse quand même, le problème est côté frontend.');
  } else {
    console.log('❌ bcrypt dit FALSE → le hash en base NE CORRESPOND PAS à ce mot de passe.');
    console.log('   → Le mot de passe que tu tapes n\'est pas celui qui a généré ce hash.');
    console.log('   → Génère un nouveau hash (commande ci-dessous) et remplace-le en base.');
  }

  await conn.end();
}

main().catch(err => {
  console.error('💥 Erreur:', err.message);
  process.exit(1);
});