/**
 * Script Verifikasi Otomatis (Live Supabase 3 Role + Audit Kesiapan Play Store)
 * Jalankan dengan: npm run verify:health  atau  npm run verify:all
 */
const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

const ROOT = path.resolve(__dirname, '..');

function loadEnvFallback() {
  const envPath = path.join(ROOT, '.env');
  const vars = {};
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.+)\s*$/);
      if (m) vars[m[1]] = m[2].trim();
    }
  }
  return {
    url:
      process.env.EXPO_PUBLIC_SUPABASE_URL ||
      vars.EXPO_PUBLIC_SUPABASE_URL ||
      'https://kfdbrnyqizieefpurwvl.supabase.co',
    key:
      process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      vars.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      'sb_publishable_lafEeaEp6WnKadOHjYMPSQ_deMpeKlq',
  };
}

function walkFiles(dir) {
  let out = [];
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out = out.concat(walkFiles(full));
    else if (full.endsWith('.ts') || full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

function searchInSrc(regex) {
  const files = [...walkFiles(path.join(ROOT, 'src')), path.join(ROOT, 'App.tsx')];
  return files.some((f) => fs.existsSync(f) && regex.test(fs.readFileSync(f, 'utf8')));
}

async function runLiveSupabaseChecks() {
  console.log('\n======================================================');
  console.log(' 1. LIVE SUPABASE CLOUD CHECK (3 ROLE + RPC PIN)');
  console.log('======================================================');

  const { url, key } = loadEnvFallback();
  const accounts = [
    { role: 'OWNER', email: 'owner@deepos6.id' },
    { role: 'KASIR', email: 'kasir@deepos6.id' },
    { role: 'DAPUR', email: 'dapur@deepos6.id' },
  ];

  let allPassed = true;

  for (const acc of accounts) {
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const auth = await client.auth.signInWithPassword({
      email: acc.email,
      password: process.env.TEST_DEMO_PASSWORD || 'DeePOS2026!',
    });

    if (auth.error || !auth.data.session) {
      console.log(` [FAIL] ${acc.role} (${acc.email}): ${auth.error?.message || 'Login gagal'}`);
      allPassed = false;
      continue;
    }

    const storeRes = await client.from('stores').select('id, name, store_code').limit(1);
    const prodRes = await client.from('products').select('id');
    const ingRes = await client.from('ingredients').select('id');
    const store = storeRes.data?.[0];

    let pinStatus = '-';
    if (acc.role === 'KASIR' && store?.id) {
      const rpc = await client.rpc('verify_pin_and_log', {
        p_store_id: store.id,
        p_pin: '1234',
        p_action: 'Automated Health Check PIN',
        p_requester_name: 'Health Script',
        p_require_owner: true,
      });
      const valid = rpc.data?.[0]?.valid === true;
      pinStatus = valid ? 'RPC PIN OK' : 'RPC PIN FAIL';
      if (!valid) allPassed = false;
    }

    console.log(
      ` [PASS] ${acc.role.padEnd(5)} | Toko: ${store?.store_code || '-'} | Menu: ${
        prodRes.data?.length ?? 0
      } | Bahan: ${ingRes.data?.length ?? 0} | PIN: ${pinStatus}`
    );
  }

  return allPassed;
}

function runPlayStoreReadinessChecklist() {
  console.log('\n======================================================');
  console.log(' 2. SCORECARD KESIAPAN GOOGLE PLAY STORE (TAHAP 1 & 2)');
  console.log('======================================================');

  const appJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'app.json'), 'utf8'));
  const easJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'eas.json'), 'utf8'));

  const checks = [
    {
      stage: 'CORE',
      label: 'Konfigurasi build Android di eas.json (preview APK & production AAB default)',
      ok:
        easJson.build?.preview?.android?.buildType === 'apk' &&
        easJson.build?.production?.distribution !== 'internal' &&
        easJson.build?.production?.android?.buildType !== 'apk',
    },
    {
      stage: 'CORE',
      label: 'Font ikon native (assets/fonts/ionicons.ttf) terpasang',
      ok: fs.existsSync(path.join(ROOT, 'assets/fonts/ionicons.ttf')),
    },
    {
      stage: 'TAHAP 1',
      label: 'Fitur Lupa Password (resetPasswordForEmail)',
      ok: searchInSrc(/resetPasswordForEmail/),
    },
    {
      stage: 'TAHAP 1',
      label: 'Fitur Hapus Akun Mandiri (In-App Account Deletion)',
      ok: searchInSrc(/(deleteMyAccount|delete_own_account|Hapus Akun)/),
    },
    {
      stage: 'TAHAP 2',
      label: 'Global ErrorBoundary (Proteksi anti-crash layar putih)',
      ok: searchInSrc(/(componentDidCatch|getDerivedStateFromError|ErrorBoundary)/),
    },
    {
      stage: 'TAHAP 2',
      label: 'Banner Status Koneksi Offline / Reconnect',
      ok: searchInSrc(/(OfflineBanner|NetInfo|Koneksi terputus|Sedang offline)/i),
    },
    {
      stage: 'TAHAP 2',
      label: 'Splash Screen Android Stabil (app.json expo-splash-screen backgroundColor)',
      ok: Boolean(
        appJson.expo?.splash?.backgroundColor ||
          (appJson.expo?.plugins || []).find(
            (p) => Array.isArray(p) && p[0] === 'expo-splash-screen' && p[1]?.backgroundColor
          )
      ),
    },
  ];

  let passedCount = 0;
  for (const c of checks) {
    if (c.ok) passedCount++;
    const tag = c.ok ? '[PASS]' : '[TODO]';
    console.log(` ${tag} (${c.stage.padEnd(7)}) ${c.label}`);
  }

  const pct = Math.round((passedCount / checks.length) * 100);
  console.log(`\n Progress Checklist Play Store: ${passedCount}/${checks.length} (${pct}%)`);
  console.log('======================================================\n');
}

async function main() {
  const supabaseOk = await runLiveSupabaseChecks();
  runPlayStoreReadinessChecklist();
  if (!supabaseOk) {
    console.error('Sebagian pengecekan Live Supabase gagal!');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Error saat verifikasi:', err);
  process.exit(1);
});
