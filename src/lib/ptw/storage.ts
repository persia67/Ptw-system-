import { DEFAULT_SETTINGS, STATUS_LABEL, permitTypeShort } from "./defaults";
import { toJalaliDateTime } from "./date";
import type { PtwDatabase, Permit, Settings } from "./types";

const KEY = "ptw-db-v1";

export const emptyDb = (): PtwDatabase => ({
  version: 1,
  permits: [],
  settings: DEFAULT_SETTINGS,
});

export function loadDb(): PtwDatabase {
  if (typeof window === "undefined") return emptyDb();
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return emptyDb();
    const parsed = JSON.parse(raw) as PtwDatabase;
    const settings = parsed?.settings || {};
    return {
      version: 1,
      permits: Array.isArray(parsed?.permits) ? parsed.permits : [],
      settings: {
        ...DEFAULT_SETTINGS,
        ...settings,
        currentUser: {
          ...DEFAULT_SETTINGS.currentUser,
          ...(settings.currentUser || {}),
        },
        units:
          Array.isArray(settings.units) && settings.units.length > 0
            ? settings.units
            : DEFAULT_SETTINGS.units,
        workflow:
          Array.isArray(settings.workflow) && settings.workflow.length > 0
            ? settings.workflow
            : DEFAULT_SETTINGS.workflow,
        people:
          Array.isArray(settings.people) && settings.people.length > 0
            ? settings.people.map((p: Partial<Person>, idx: number) => {
                const def = DEFAULT_SETTINGS.people[idx] || DEFAULT_SETTINGS.people[0];
                return {
                  ...def,
                  ...p,
                  personnelCode: p.personnelCode || def?.personnelCode || `100${idx + 1}`,
                  nationalId: p.nationalId || def?.nationalId || `001234567${idx + 1}`,
                  roleType: p.roleType || def?.roleType || "both",
                  canRequestPermit: p.canRequestPermit ?? def?.canRequestPermit ?? true,
                  canSign: p.canSign ?? def?.canSign ?? true,
                };
              })
            : DEFAULT_SETTINGS.people,
        defaultDurationHours: {
          ...DEFAULT_SETTINGS.defaultDurationHours,
          ...(settings.defaultDurationHours || {}),
        },
        otpConfig: {
          ...DEFAULT_SETTINGS.otpConfig,
          ...(settings.otpConfig || {}),
        },
        authConfig: {
          ...DEFAULT_SETTINGS.authConfig,
          ...(settings.authConfig || {}),
        },
        smsIr: {
          ...DEFAULT_SETTINGS.smsIr,
          ...(settings.smsIr || {}),
        },
      } as Settings,
      settingsUpdatedAt: parsed?.settingsUpdatedAt,
    };
  } catch {
    return emptyDb();
  }
}

export function saveDb(db: PtwDatabase) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(db));
  window.dispatchEvent(new CustomEvent("ptw-db-changed"));
}

export function exportDb(db: PtwDatabase) {
  try {
    const blob = new Blob([JSON.stringify(db, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ptw-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  } catch (err) {
    console.error("Export DB error:", err);
  }
}

export function exportCsv(permits: Permit[]) {
  try {
    const head = [
      "شماره مجوز",
      "نوع مجوز",
      "واحد عملیاتی",
      "محل دقیق",
      "شرح کار",
      "پیمانکار / مجری",
      "نام سرپرست",
      "تاریخ شروع",
      "تاریخ پایان",
      "وضعیت",
    ];
    const rows = (permits || []).map((p) => [
      p?.number ?? "",
      permitTypeShort(p?.type, p?.customTypeTitle),
      p?.unit ?? "",
      p?.location ?? "",
      String(p?.description ?? "").replace(/[\r\n]+/g, " "),
      p?.contractor ?? "",
      p?.supervisorName ?? "",
      toJalaliDateTime(p?.startAt),
      toJalaliDateTime(p?.endAt),
      p?.status && STATUS_LABEL[p.status] ? STATUS_LABEL[p.status] : (p?.status ?? ""),
    ]);
    const csv = [head, ...rows]
      .map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ptw-archive-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 200);
  } catch (err) {
    console.error("Export CSV error:", err);
  }
}

export function importDbFromFile(file: File): Promise<PtwDatabase> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as PtwDatabase;
        if (!parsed || !Array.isArray(parsed.permits)) throw new Error("bad");
        resolve({
          version: 1,
          permits: parsed.permits,
          settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
        });
      } catch {
        reject(new Error("فایل پشتیبان معتبر نیست"));
      }
    };
    reader.onerror = () => reject(new Error("خواندن فایل ناموفق بود"));
    reader.readAsText(file);
  });
}
