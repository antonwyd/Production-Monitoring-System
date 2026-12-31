import Link from "next/link";
import AppShell from "@/components/AppShell";
import DownloadMenu from "@/components/report/DownloadMenu";
import { n0, Panel } from "@/components/press/ui";
import { PpicHeader } from "@/components/ppic/ui";
import UploadKapasitas from "@/components/ppic/UploadKapasitas";
import EditKapasitas from "@/components/ppic/EditKapasitas";
import { ICO, Kpi, KpiAngka } from "@/components/press/PressDash";
import { requirePageRole } from "@/lib/auth";
import { supaReady } from "@/lib/db/supa";
import { lihatMolding, lihatPress } from "@/lib/features";
import { pcsJamMolding } from "@/lib/kapasitas";
import { dataKapasitas } from "@/lib/kapasitasData";
import { JAM_MOLDING } from "@/lib/molding/data";
import { kunciType } from "@/lib/molding/logic";
import { bolehEditPlan } from "@/lib/ppic";

export const metadata = { title: "PPIC: Kapasitas" };
export const dynamic = "force-dynamic";

type Tab = "press" | "molding" | "barel" | "washing";
const LINE: Record<string, string> = { kakei: "Kakeishiki", jiki: "Jiki" };
const n1 = (v: number | null | undefined) =>
  v == null ? "-" : v.toLocaleString("id-ID", { maximumFractionDigits: 1 });

export default async function KapasitasPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const session = await requirePageRole(["leader", "manager", "admin", "ppic"]);
  const canEdit = bolehEditPlan(session.role);
  const tabs: { k: Tab; t: string }[] = [
    ...(lihatPress(session.role) ? [{ k: "press" as const, t: "Press" }] : []),
    ...(lihatMolding(session.role)
      ? [{ k: "molding" as const, t: "Molding" }]
      : []),
    { k: "barel", t: "Barrel" },
    { k: "washing", t: "Washing" },
  ];
  const q = (await searchParams).tab;
  const tab: Tab = tabs.find((t) => t.k === q)?.k ?? tabs[0].k;
  const d = supaReady() ? await dataKapasitas() : null;

  return (
    <AppShell session={session} active="ppic-kapasitas">
      <div className="w-full px-4 pb-10 pt-6 lg:px-8">
        <PpicHeader
          active="kapasitas"
          title="Kapasitas Harian"
          sub="Target harian tiap section = kapasitas 100%. Total bulanan dibanding Monthly Production Plan."
          actions={
            d && (
              <DownloadMenu
                secondary
                links={[
                  {
                    label: "Excel",
                    hint: "Master kapasitas semua section",
                    href: "/api/ppic/unduh/kapasitas.xlsx",
                  },
                  {
                    label: "PDF",
                    hint: "Siap cetak (A4)",
                    href: "/api/ppic/unduh/kapasitas.pdf",
                  },
                ]}
              />
            )
          }
        />
        <nav className="mb-5 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <Link
              key={t.k}
              href={`/ppic/kapasitas?tab=${t.k}`}
              className={`rounded-xl px-4 py-2 text-sm font-semibold ring-1 transition ${t.k === tab ? "bg-slate-900 text-white ring-slate-900" : "bg-white text-slate-700 ring-slate-200 hover:ring-slate-400"}`}
            >
              {t.t}
            </Link>
          ))}
        </nav>
        {!d ? (
          <Panel>
            <div className="py-10 text-center text-slate-500">
              Database produksi belum disambungkan.
            </div>
          </Panel>
        ) : (
          <div className="grid min-w-0 gap-5 [&>*]:min-w-0">
            {tab === "press" && <Press d={d} canEdit={canEdit} />}
            {tab === "molding" && <Molding d={d} canEdit={canEdit} />}
            {tab === "barel" && <Barel d={d} canEdit={canEdit} />}
            {tab === "washing" && <Washing d={d} canEdit={canEdit} />}
          </div>
        )}
      </div>
    </AppShell>
  );
}

type D = Awaited<ReturnType<typeof dataKapasitas>>;
const th = "px-3 py-2.5 text-right";
const td = "px-3 py-2.5 text-right tabular-nums";

function Tabel({
  head,
  children,
}: {
  head: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {head}
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

function Press({ d, canEdit }: { d: D; canEdit: boolean }) {
  const rows = d.press.map((m) => ({
    m,
    pj: Number(m.std_pcs_jam) || 0,
    jam: Number(m.jam_plan_hari) || 0,
  }));
  const hari = rows.reduce((a, r) => a + r.pj * r.jam, 0);
  const kosong = rows.filter((r) => !r.pj || !r.jam).length;
  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi
          icon={ICO.box}
          title="Kapasitas per hari"
          help="Jumlah kapasitas 100% semua MC aktif per hari kerja."
        >
          <KpiAngka value={hari} unit="pcs" />
        </Kpi>
        <Kpi
          icon={ICO.clock}
          title="MC aktif"
          tone="blue"
          help="MC Press yang aktif di master."
        >
          <KpiAngka value={rows.length} unit="MC" />
        </Kpi>
        <Kpi
          icon={ICO.alert}
          title="Belum lengkap"
          tone="rose"
          help="MC yang pcs/jam atau jam kerjanya masih kosong."
          badge={{
            t: kosong ? "Perlu diisi" : "Lengkap",
            tone: kosong ? "bad" : "ok",
          }}
        >
          <KpiAngka value={kosong} unit="MC" />
        </Kpi>
      </section>
      {canEdit && (
        <UploadKapasitas
          template="/template/kapasitas-press.xlsx"
          label="kapasitas Press per MC"
        />
      )}
      <EditKapasitas
        mode="press"
        judul="Kapasitas per MC"
        sub="Target harian tiap MC = pcs/jam × jam kerja per hari. Klik Ubah langsung untuk mengubah tanpa upload."
        canEdit={canEdit}
        kunci={["mc"]}
        kolom={[
          { k: "mc", l: "MC", jenis: "teks" },
          { k: "type", l: "Type", jenis: "teks" },
          { k: "pcs_jam", l: "pcs / jam", jenis: "angka", edit: true },
          { k: "jam_hari", l: "Jam / hari", jenis: "desimal", edit: true },
        ]}
        rows={rows.map(({ m, pj, jam }) => ({
          mc: m.kode,
          type: m.type_utama ?? "",
          pcs_jam: pj ? String(pj) : "",
          jam_hari: jam ? String(jam) : "",
        }))}
      />
    </>
  );
}

function Molding({ d, canEdit }: { d: D; canEdit: boolean }) {
  const { mesin, kap, master } = d.molding;
  const K = new Map(kap.map((k) => [`${kunciType(k.type)}|${k.mesin_id}`, k]));
  const M = new Map(master.map((t) => [kunciType(t.kode), t]));
  const kode = new Map(mesin.map((m) => [m.id, m.kode]));
  const now = mesin.map((m) => {
    const k = m.typeAktif
      ? K.get(`${kunciType(m.typeAktif)}|${m.id}`)
      : undefined;
    const t = m.typeAktif ? M.get(kunciType(m.typeAktif)) : undefined;
    const pj = k ? Number(k.pcs_jam) : pcsJamMolding(t?.ct, t?.cavity);
    const jam = k ? Number(k.jam_hari) : JAM_MOLDING;
    return { m, pj, jam, sumber: k ? "master" : pj ? "ct" : "kosong" };
  });
  const hari = now.reduce((a, r) => a + (r.pj ?? 0) * r.jam, 0);
  const tipeKap = master
    .map((t) => ({ t, pj: pcsJamMolding(t.ct, t.cavity) }))
    .filter((x) => x.pj);
  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi
          icon={ICO.box}
          title="Kapasitas per hari"
          help="Jumlah kapasitas type yang sedang jalan di tiap MC."
        >
          <KpiAngka value={hari} unit="pcs" />
        </Kpi>
        <Kpi
          icon={ICO.stock}
          title="Type dengan kapasitas"
          tone="blue"
          help="Type yang sudah punya cycle time + cavity di master (kapasitas otomatis), ditambah kombinasi type × MC khusus."
          badge={{
            t: kap.length ? `${kap.length} type × MC` : "CT × cavity",
            tone: "muted",
          }}
        >
          <KpiAngka
            value={tipeKap.length}
            unit={`dari ${master.length} type`}
          />
        </Kpi>
        <Kpi
          icon={ICO.alert}
          title="MC tanpa type"
          tone="rose"
          help="MC yang belum punya type aktif, jadi belum punya target harian."
          badge={{ t: "Type per MC", tone: "muted" }}
        >
          <KpiAngka
            value={now.filter((r) => !r.m.typeAktif).length}
            unit="MC"
          />
        </Kpi>
      </section>
      {canEdit && (
        <UploadKapasitas
          template="/template/kapasitas-molding.xlsx"
          label="kapasitas Molding per Type × MC"
        />
      )}
      <Panel
        title="Target harian sekarang"
        sub="Type aktif tiap MC (menu Type per MC) × kapasitas type itu di MC itu."
        pad={false}
      >
        <Tabel
          head={
            <tr>
              <th className="px-5 py-2.5 text-left">MC</th>
              <th className="px-3 py-2.5 text-left">Type aktif</th>
              <th className={th}>pcs / jam</th>
              <th className={th}>Jam / hari</th>
              <th className={th}>Kapasitas / hari</th>
              <th className="px-5 py-2.5 text-left">Sumber</th>
            </tr>
          }
        >
          {now.map(({ m, pj, jam, sumber }) => (
            <tr key={m.id} className="hover:bg-slate-50/70">
              <td className="px-5 py-2.5 font-semibold text-slate-900">
                {m.kode}{" "}
                <span className="ml-1 text-xs font-normal text-slate-400">
                  {m.jenis ?? ""}
                </span>
              </td>
              <td className="px-3 py-2.5 text-slate-700">
                {m.typeAktif ?? (
                  <span className="text-slate-400">belum diisi</span>
                )}
              </td>
              <td className={td}>{pj ? n0(pj) : "–"}</td>
              <td className={td}>{pj ? n1(jam) : "–"}</td>
              <td className={`${td} font-semibold text-slate-900`}>
                {pj ? n0(pj * jam) : "–"}
              </td>
              <td className="px-5 py-2.5 text-xs">
                {sumber === "master" ? (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700">
                    Master type × MC
                  </span>
                ) : sumber === "ct" ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">
                    CT × cavity, {JAM_MOLDING} jam
                  </span>
                ) : (
                  <span className="text-slate-400">–</span>
                )}
              </td>
            </tr>
          ))}
        </Tabel>
      </Panel>
      <EditKapasitas
        mode="molding"
        judul="Kapasitas per type"
        sub={`3600 ÷ cycle time × cavity aktif × ${JAM_MOLDING} jam. Dipakai untuk MC yang menjalankan type itu (kecuali ada baris type × MC khusus).`}
        canEdit={canEdit}
        kunci={["kode"]}
        bisaTambah
        kosongBaru={{ kode: "", ct: "", cavity: "" }}
        kolom={[
          { k: "kode", l: "Type", jenis: "teks" },
          { k: "ct", l: "CT (detik)", jenis: "desimal", edit: true },
          { k: "cavity", l: "Cavity", jenis: "cavity", edit: true },
        ]}
        rows={master.map((t) => ({
          kode: t.kode,
          ct: t.ct != null ? String(Number(t.ct)) : "",
          cavity: t.cavity ?? "",
        }))}
      />
      {kap.length > 0 && (
        <Panel
          title="Master kapasitas type × MC"
          sub={`${kap.length} kombinasi`}
          pad={false}
        >
          <Tabel
            head={
              <tr>
                <th className="px-5 py-2.5 text-left">Type</th>
                <th className="px-3 py-2.5 text-left">MC</th>
                <th className={th}>CT (detik)</th>
                <th className={th}>Cavity</th>
                <th className={th}>pcs / jam</th>
                <th className={th}>Jam / hari</th>
                <th className={`${th} pr-5`}>Kapasitas / hari</th>
              </tr>
            }
          >
            {[...kap]
              .sort(
                (a, b) =>
                  a.type.localeCompare(b.type) ||
                  (kode.get(a.mesin_id) ?? "").localeCompare(
                    kode.get(b.mesin_id) ?? "",
                  ),
              )
              .map((k) => (
                <tr
                  key={`${k.type}|${k.mesin_id}`}
                  className="hover:bg-slate-50/70"
                >
                  <td className="px-5 py-2.5 font-semibold text-slate-900">
                    {k.type}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700">
                    {kode.get(k.mesin_id) ?? "?"}
                  </td>
                  <td className={td}>{n1(k.ct)}</td>
                  <td className={td}>
                    {k.cavity_aktif
                      ? `${k.cavity_aktif}${k.cavity_total ? `/${k.cavity_total}` : ""}`
                      : "–"}
                  </td>
                  <td className={td}>{n0(Number(k.pcs_jam))}</td>
                  <td className={td}>{n1(Number(k.jam_hari))}</td>
                  <td className={`${td} pr-5 font-semibold text-slate-900`}>
                    {n0(Number(k.pcs_jam) * Number(k.jam_hari))}
                  </td>
                </tr>
              ))}
          </Tabel>
        </Panel>
      )}
    </>
  );
}

function Barel({ d, canEdit }: { d: D; canEdit: boolean }) {
  const { type, bulan: setBulan } = d.barel;
  const mcHari = (l: "kakei" | "jiki") =>
    Number(
      setBulan.find((x) => x.line === l)?.plan_mc_hari ??
        (l === "kakei" ? 150 : 82),
    );
  const aktif = type.filter((t) => t.aktif);
  const kosong = aktif.filter((t) => !t.qty_kakei && !t.qty_jiki).length;
  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {(["kakei", "jiki"] as const).map((l) => {
          return (
            <Kpi
              key={l}
              icon={ICO.box}
              title={`Kapasitas ${LINE[l]}`}
              help="Target harian line ini (M/c per hari, bulan ini)."
              badge={{ t: "Target harian", tone: "muted" }}
            >
              <KpiAngka value={mcHari(l)} unit="M/c / hari" />
            </Kpi>
          );
        })}
        <Kpi
          icon={ICO.alert}
          title="Type tanpa QTY"
          tone="rose"
          help="Type aktif yang QTY per M/c-nya masih kosong."
          badge={{
            t: kosong ? "Perlu diisi" : "Lengkap",
            tone: kosong ? "bad" : "ok",
          }}
        >
          <KpiAngka value={kosong} unit="type" />
        </Kpi>
      </section>
      {canEdit && (
        <UploadKapasitas
          template="/template/konversi-barrel-washing.xlsx"
          label="konversi Barrel & Washing"
        />
      )}
      <EditKapasitas
        mode="barel_line"
        judul="Kapasitas line (M/c per hari)"
        sub="Target harian Barrel. Perubahan berlaku untuk bulan ini dan bulan berikutnya."
        canEdit={canEdit}
        kunci={["line"]}
        kolom={[
          { k: "nama", l: "Line", jenis: "teks" },
          {
            k: "mc_hari",
            l: "M/c (tsubo) per hari",
            jenis: "angka",
            edit: true,
          },
        ]}
        rows={(["kakei", "jiki"] as const).map((l) => ({
          line: l,
          nama: LINE[l],
          mc_hari: String(mcHari(l)),
        }))}
      />
      <EditKapasitas
        mode="barel"
        judul="Standar pcs per tsubo"
        sub="Konversi plan pcs ke tsubo, dan actual tsubo ke pcs. Sama untuk Kakeishiki dan Jiki."
        canEdit={canEdit}
        kunci={["type", "d"]}
        bisaTambah
        kosongBaru={{ type: "", d: "D1", qty: "" }}
        kolom={[
          { k: "type", l: "Type", jenis: "teks" },
          { k: "d", l: "D", jenis: "d" },
          { k: "qty", l: "pcs / tsubo", jenis: "angka", edit: true },
        ]}
        rows={aktif.map((t) => ({
          type: t.type,
          d: t.d,
          qty:
            (t.qty_kakei ?? t.qty_jiki)
              ? String(Number(t.qty_kakei ?? t.qty_jiki))
              : "",
        }))}
      />
    </>
  );
}

function Washing({ d, canEdit }: { d: D; canEdit: boolean }) {
  const { type, mesin } = d.washing;
  const isi = type.filter((t) => t.qty_busket).length;
  const busket = mesin.reduce(
    (a, m) => a + Number(m.busket_jam) * Number(m.jam_hari),
    0,
  );
  return (
    <>
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Kpi
          icon={ICO.box}
          title="Kapasitas per hari"
          help="Jumlah busket per hari semua mesin washing."
        >
          <KpiAngka value={busket} unit="busket" />
        </Kpi>
        <Kpi
          icon={ICO.stock}
          title="Type dengan QTY"
          tone="blue"
          help="Type washing yang sudah punya QTY pcs per busket."
          badge={{
            t: type.length
              ? `${Math.round((isi / type.length) * 100)}%`
              : "Belum ada",
            tone: isi === type.length && isi ? "ok" : "warn",
          }}
        >
          <KpiAngka value={isi} unit={`/ ${type.length} type`} />
        </Kpi>
        <Kpi
          icon={ICO.clock}
          title="Mesin washing"
          tone="violet"
          help="Mesin washing yang kapasitasnya sudah diisi."
        >
          <KpiAngka value={mesin.length} unit="mesin" />
        </Kpi>
      </section>
      {canEdit && (
        <UploadKapasitas
          template="/template/konversi-barrel-washing.xlsx"
          label="konversi Barrel & Washing"
        />
      )}
      {type.length === 0 ? (
        <Panel>
          <div className="py-10 text-center">
            <div className="font-semibold text-slate-800">
              Master Washing belum diisi
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Isi sheet Washing dan Washing Mesin di template Barrel & Washing,
              lalu upload.
            </p>
          </div>
        </Panel>
      ) : (
        <div className="grid gap-5 xl:grid-cols-3 [&>*]:min-w-0">
          <Panel
            title="QTY pcs per busket"
            className="xl:col-span-2"
            pad={false}
          >
            <Tabel
              head={
                <tr>
                  <th className="px-5 py-2.5 text-left">Kelompok</th>
                  <th className="px-3 py-2.5 text-left">Type</th>
                  <th className="px-3 py-2.5 text-left">D</th>
                  <th className={th}>pcs / busket</th>
                  <th className="px-5 py-2.5 text-left">Mesin</th>
                </tr>
              }
            >
              {type.map((t) => (
                <tr
                  key={`${t.kelompok}|${t.type}|${t.d}`}
                  className="hover:bg-slate-50/70"
                >
                  <td className="px-5 py-2.5 text-slate-600">{t.kelompok}</td>
                  <td className="px-3 py-2.5 font-semibold text-slate-900">
                    {t.type}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600">{t.d || "–"}</td>
                  <td className={td}>
                    {t.qty_busket ? (
                      n0(Number(t.qty_busket))
                    ) : (
                      <span className="text-rose-600">kosong</span>
                    )}
                  </td>
                  <td className="px-5 py-2.5 text-slate-600">
                    {t.mesin ?? "semua"}
                  </td>
                </tr>
              ))}
            </Tabel>
          </Panel>
          <Panel title="Mesin washing" pad={false}>
            <Tabel
              head={
                <tr>
                  <th className="px-5 py-2.5 text-left">Mesin</th>
                  <th className={th}>Busket / jam</th>
                  <th className={`${th} pr-5`}>Busket / hari</th>
                </tr>
              }
            >
              {mesin.map((m) => (
                <tr key={m.mesin}>
                  <td className="px-5 py-2.5 font-semibold text-slate-900">
                    {m.mesin}
                  </td>
                  <td className={td}>{n1(Number(m.busket_jam))}</td>
                  <td className={`${td} pr-5`}>
                    {n0(Number(m.busket_jam) * Number(m.jam_hari))}
                  </td>
                </tr>
              ))}
            </Tabel>
          </Panel>
        </div>
      )}
    </>
  );
}
