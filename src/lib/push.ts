import * as webpushNS from "web-push";
import { buatKlienSupabaseAdmin } from "@/lib/supabase/admin";
import { ambilOriginSitus } from "@/lib/situs";
import { ambilPengaturanSitusSegar } from "@/lib/pengaturan";

const webpush =
  (webpushNS as unknown as { default?: typeof webpushNS }).default ?? webpushNS;

function bersihkanEnv(nilai: string | undefined): string {
  return (nilai || "").trim().replace(/^["']|["']$/g, "").trim();
}

export async function ambilVapidPublicKey(): Promise<string> {
  const dariEnv = bersihkanEnv(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
  if (dariEnv) return dariEnv;

  try {
    const adminDb = buatKlienSupabaseAdmin();
    const { data } = await adminDb
      .from("pengaturan_situs")
      .select("vapid_public_key")
      .eq("id", 1)
      .maybeSingle();
    return bersihkanEnv(
      (data as { vapid_public_key?: string | null } | null)?.vapid_public_key ??
        undefined
    );
  } catch {
    return "";
  }
}

async function ambilKunciVapid(): Promise<{
  publicKey: string;
  privateKey: string;
}> {
  const envPublic = bersihkanEnv(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY);
  const envPrivate = bersihkanEnv(process.env.VAPID_PRIVATE_KEY);
  if (envPublic && envPrivate) {
    return { publicKey: envPublic, privateKey: envPrivate };
  }

  try {
    const adminDb = buatKlienSupabaseAdmin();
    const [{ data: pengaturan }, { data: rahasia }] = await Promise.all([
      adminDb
        .from("pengaturan_situs")
        .select("vapid_public_key")
        .eq("id", 1)
        .maybeSingle(),
      adminDb
        .from("rahasia_sistem")
        .select("nilai")
        .eq("kunci", "vapid_private_key")
        .maybeSingle(),
    ]);

    const dbPublic = bersihkanEnv(
      (pengaturan as { vapid_public_key?: string | null } | null)
        ?.vapid_public_key ?? undefined
    );
    const dbPrivate = bersihkanEnv(
      (rahasia as { nilai?: string | null } | null)?.nilai ?? undefined
    );

    return {
      publicKey: envPublic || dbPublic,
      privateKey: envPrivate || dbPrivate,
    };
  } catch {
    return { publicKey: envPublic, privateKey: envPrivate };
  }
}

export async function apakahPushTerkonfigurasi(): Promise<boolean> {
  const { publicKey, privateKey } = await ambilKunciVapid();
  return Boolean(publicKey && privateKey);
}

/**
 * Membuat pasangan kunci VAPID baru HANYA jika belum ada di env maupun database.
 * Tidak pernah menimpa kunci lama agar langganan push aktif tidak rusak.
 */
export async function generateDanSimpanVapidJikaBelumAda(): Promise<{
  publicKey: string;
  baruDibuat: boolean;
}> {
  const ada = await ambilKunciVapid();
  if (ada.publicKey && ada.privateKey) {
    return { publicKey: ada.publicKey, baruDibuat: false };
  }

  const keys = webpush.generateVAPIDKeys();
  const adminDb = buatKlienSupabaseAdmin();

  const { error: errRahasia } = await adminDb.from("rahasia_sistem").upsert(
    {
      kunci: "vapid_private_key",
      nilai: keys.privateKey,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "kunci" }
  );

  if (errRahasia) {
    throw new Error(
      `Gagal menyimpan kunci privat VAPID: ${errRahasia.message}`
    );
  }

  return { publicKey: keys.publicKey, baruDibuat: true };
}

async function inisialisasiWebPush(): Promise<boolean> {
  const { publicKey, privateKey } = await ambilKunciVapid();
  if (!publicKey || !privateKey) return false;

  const originSitus = ambilOriginSitus();
  let fallbackSubject = originSitus.startsWith("https://")
    ? originSitus
    : "mailto:admin@localhost.localdomain";

  if (!bersihkanEnv(process.env.VAPID_SUBJECT)) {
    try {
      const adminDb = buatKlienSupabaseAdmin();
      const { data: adminPertama } = await adminDb
        .from("profil")
        .select("email")
        .eq("peran", "admin")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      const emailAdmin = bersihkanEnv(
        (adminPertama as { email?: string | null } | null)?.email ?? undefined
      );
      if (emailAdmin && emailAdmin.includes("@")) {
        fallbackSubject = `mailto:${emailAdmin}`;
      }
    } catch {
      // Gunakan fallback origin/default
    }
  }

  let subject = bersihkanEnv(process.env.VAPID_SUBJECT) || fallbackSubject;

  if (
    !subject.startsWith("mailto:") &&
    !subject.startsWith("https://") &&
    !subject.startsWith("http://")
  ) {
    subject = subject.includes("@") ? `mailto:${subject}` : fallbackSubject;
  }

  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export function formatTemplateNotifikasi(
  template: string,
  variabel: {
    judul: string;
    jumlah?: number | string;
    durasi?: string;
    kkm?: number | string;
    sisa_waktu?: string;
  }
): string {
  return template
    .replace(/\{judul\}/gi, variabel.judul)
    .replace(/\{jumlah\}/gi, String(variabel.jumlah ?? ""))
    .replace(/\{durasi\}/gi, variabel.durasi ?? "")
    .replace(/\{kkm\}/gi, String(variabel.kkm ?? ""))
    .replace(/\{sisa_waktu\}/gi, variabel.sisa_waktu ?? "");
}

async function kirimKeDaftarLangganan(
  adminDb: ReturnType<typeof buatKlienSupabaseAdmin>,
  daftarLangganan: Array<{
    endpoint: string;
    p256dh: string;
    auth: string;
  }>,
  {
    judul,
    isi,
    url = "/ujian",
    image,
  }: {
    judul: string;
    isi: string;
    url?: string;
    image?: string;
  }
): Promise<{ terkirim: number; gagal: number; total: number }> {
  if (daftarLangganan.length === 0) {
    return { terkirim: 0, gagal: 0, total: 0 };
  }

  let imageAbsolut: string | undefined;
  const imgBersih = (image || "").trim();
  if (imgBersih) {
    imageAbsolut = imgBersih.startsWith("http")
      ? imgBersih
      : `${ambilOriginSitus()}${imgBersih.startsWith("/") ? "" : "/"}${imgBersih}`;
  }

  let versiIkon = "1";
  try {
    const pengaturan = await ambilPengaturanSitusSegar();
    if (pengaturan.updated_at) {
      versiIkon = String(Date.parse(pengaturan.updated_at) || "1");
    }
  } catch {
    // Gunakan fallback versi default
  }

  const origin = ambilOriginSitus();
  const payload = JSON.stringify({
    title: judul,
    body: isi,
    url,
    icon: `${origin}/pwa-icon/192?v=${versiIkon}`,
    badge: `${origin}/pwa-icon/96?badge=1&v=${versiIkon}`,
    ...(imageAbsolut ? { image: imageAbsolut } : {}),
  });

  let terkirim = 0;
  let gagal = 0;
  const endpointKadaluarsa: string[] = [];

  await Promise.all(
    daftarLangganan.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          },
          payload
        );
        terkirim += 1;
      } catch (err: unknown) {
        gagal += 1;
        const statusCode =
          typeof err === "object" && err !== null && "statusCode" in err
            ? Number((err as { statusCode?: number }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          endpointKadaluarsa.push(sub.endpoint);
        }
      }
    })
  );

  if (endpointKadaluarsa.length > 0) {
    await adminDb
      .from("push_subscriptions")
      .delete()
      .in("endpoint", endpointKadaluarsa);
  }

  return { terkirim, gagal, total: daftarLangganan.length };
}

export async function kirimPushKeSemua({
  judul,
  isi,
  url = "/ujian",
  image,
}: {
  judul: string;
  isi: string;
  url?: string;
  image?: string;
}): Promise<{ terkirim: number; gagal: number; total: number }> {
  if (!(await inisialisasiWebPush())) {
    return { terkirim: 0, gagal: 0, total: 0 };
  }

  const adminDb = buatKlienSupabaseAdmin();
  const { data: daftarLangganan, error } = await adminDb
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth");

  if (error || !daftarLangganan || daftarLangganan.length === 0) {
    return { terkirim: 0, gagal: 0, total: 0 };
  }

  return kirimKeDaftarLangganan(adminDb, daftarLangganan, {
    judul,
    isi,
    url,
    image,
  });
}

export async function kirimPushKeUserIds({
  userIds,
  judul,
  isi,
  url = "/ujian",
  image,
}: {
  userIds: string[];
  judul: string;
  isi: string;
  url?: string;
  image?: string;
}): Promise<{ terkirim: number; gagal: number; total: number }> {
  const unik = Array.from(new Set(userIds.filter(Boolean)));
  if (unik.length === 0) {
    return { terkirim: 0, gagal: 0, total: 0 };
  }
  if (!(await inisialisasiWebPush())) {
    return { terkirim: 0, gagal: 0, total: 0 };
  }

  const adminDb = buatKlienSupabaseAdmin();
  const { data: daftarLangganan, error } = await adminDb
    .from("push_subscriptions")
    .select("endpoint, p256dh, auth")
    .in("user_id", unik);

  if (error || !daftarLangganan || daftarLangganan.length === 0) {
    return { terkirim: 0, gagal: 0, total: 0 };
  }

  return kirimKeDaftarLangganan(adminDb, daftarLangganan, {
    judul,
    isi,
    url,
    image,
  });
}

export async function kirimPushKeStaf({
  judul,
  isi,
  url = "/admin/pesan",
  image,
  hanyaAdmin = false,
}: {
  judul: string;
  isi: string;
  url?: string;
  image?: string;
  hanyaAdmin?: boolean;
}): Promise<{ terkirim: number; gagal: number; total: number }> {
  const adminDb = buatKlienSupabaseAdmin();
  const peranTarget = hanyaAdmin ? ["admin"] : ["admin", "editor_soal"];
  const { data: stafList } = await adminDb
    .from("profil")
    .select("id")
    .in("peran", peranTarget);

  const userIds = (stafList || []).map((s) => s.id);
  return kirimPushKeUserIds({ userIds, judul, isi, url, image });
}
