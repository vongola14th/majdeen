export type GradeArab = "mumtaz" | "jayyid_jiddan" | "jayyid";

export interface InfoGrade {
  grade: GradeArab | null;
  label: string;
  arab: string;
  arti: string;
  labelLengkap: string;
}

export function hitungGrade(
  nilai: number,
  nilaiKelulusan: number,
  ambangMumtaz: number = 90,
  ambangJayyidJiddan: number = 75,
  ambangJayyid: number = 60
): GradeArab | null {
  // Hanya jika lulus (nilai >= nilaiKelulusan)
  if (nilai < nilaiKelulusan) {
    return null;
  }

  if (nilai >= ambangMumtaz) {
    return "mumtaz";
  }

  if (nilai >= ambangJayyidJiddan) {
    return "jayyid_jiddan";
  }

  if (nilai >= ambangJayyid) {
    return "jayyid";
  }

  // Jika lulus KKM namun di bawah ambang Jayyid kustom, tetap minimal Jayyid karena lulus
  return "jayyid";
}

export function dapatkanInfoGrade(grade: GradeArab | string | null | undefined): InfoGrade {
  if (grade === "mumtaz") {
    return {
      grade: "mumtaz",
      label: "Mumtaz",
      arab: "ممتاز",
      arti: "Istimewa / Sangat Baik",
      labelLengkap: "Mumtaz (ممتاز) — Istimewa",
    };
  }

  if (grade === "jayyid_jiddan") {
    return {
      grade: "jayyid_jiddan",
      label: "Jayyid Jiddan",
      arab: "جيد جداً",
      arti: "Baik Sekali",
      labelLengkap: "Jayyid Jiddan (جيد جداً) — Baik Sekali",
    };
  }

  if (grade === "jayyid") {
    return {
      grade: "jayyid",
      label: "Jayyid",
      arab: "جيد",
      arti: "Baik",
      labelLengkap: "Jayyid (جيد) — Baik",
    };
  }

  return {
    grade: null,
    label: "Belum Lulus",
    arab: "",
    arti: "",
    labelLengkap: "Belum Lulus",
  };
}
