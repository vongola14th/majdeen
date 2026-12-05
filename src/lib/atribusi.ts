export const ATRIBUSI_INTI = Object.freeze({
  produk: "ArkanaCBT",
  pembuat: "Azul (Andika Zulfa Saputra)",
  instagramHandle: "andika.zulfa",
  instagramUrl: "https://instagram.com/andika.zulfa",
  kodeIntegritas: "ARKANACBT-AZUL-IG-ANDIKA-ZULFA",
});

export function rakitAtribusiProduk(): {
  awalan: string;
  namaPembuat: string;
  tautan: string;
  labelTautan: string;
} {
  return {
    awalan: "Made by",
    namaPembuat: ATRIBUSI_INTI.pembuat,
    tautan: ATRIBUSI_INTI.instagramUrl,
    labelTautan: `${ATRIBUSI_INTI.pembuat} (@${ATRIBUSI_INTI.instagramHandle})`,
  };
}
