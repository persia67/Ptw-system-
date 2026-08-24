import { createFileRoute } from "@tanstack/react-router";
import React, { useEffect, useRef, useState, useMemo, useCallback, useDeferredValue } from "react";
import { toast } from "sonner";
import {
  Plus,
  Trash2,
  Save,
  Upload,
  Download,
  RefreshCw,
  Link2,
  Unlink,
  FolderOpen,
  ShieldCheck,
  Info,
  Workflow,
  Smartphone,
  Cpu,
  Zap,
  Building2,
  Users,
  Lock,
  Layers,
  Share2,
  Search,
  ChevronRight,
  ChevronLeft,
  ScanFace,
  Fingerprint,
  FileSpreadsheet,
  CreditCard,
  UserCheck,
  RotateCcw,
} from "lucide-react";
import { AboutModal } from "@/components/ptw/about-modal";
import { N8nIntegrationModal } from "@/components/ptw/n8n-integration-modal";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { PERMIT_TYPES } from "@/lib/ptw/defaults";
import { exportDb, importDbFromFile } from "@/lib/ptw/storage";
import {
  DEFAULT_SYNC_PREFS,
  forgetSharedFile,
  getSharedHandle,
  isSyncSupported,
  loadSyncPrefs,
  pickSharedFile,
  saveSyncPrefs,
  type SyncPrefs,
} from "@/lib/ptw/sync";
import { toJalaliDateTime, fa } from "@/lib/ptw/date";
import { uid } from "@/lib/ptw/workflow";
import { FaceScannerModal } from "@/components/ptw/face-scanner-modal";
import {
  generatePersonnelTemplateCsv,
  exportPersonnelToCsv,
  parsePersonnelImportFile,
} from "@/lib/ptw/personnel-import";
import { registerBiometricCredential } from "@/lib/ptw/biometrics";
import type {
  Settings,
  WorkflowStep,
  PermitTypeId,
  MessengerChannel,
  Person,
  PersonnelRoleType,
} from "@/lib/ptw/types";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: [
      { title: "تنظیمات سامانه مجوز کار | PTW" },
      {
        name: "description",
        content: "تنظیم نام شرکت، واحدها، مراحل گردش تایید، مدت اعتبار و پشتیبان‌گیری داده‌ها.",
      },
      { property: "og:title", content: "تنظیمات سامانه مجوز کار | PTW" },
      { property: "og:description", content: "پیکربندی گردش کار و مراحل امضای مجوزها." },
    ],
  }),
  component: SettingsPage,
});

/* =========================================================================
   مؤلفه ردیف بهینه‌سازی‌شده پرسنل با React.memo جهت جلوگیری از رندرهای سنگین
   ========================================================================= */
interface PersonnelCardProps {
  person: Person;
  index: number;
  onUpdate: (id: string, patch: Partial<Person>) => void;
  onDelete: (id: string) => void;
  onEnrollFace: (person: Person, index: number) => void;
  onRegisterBio: (person: Person, index: number) => void;
}

const PersonnelCard = React.memo(function PersonnelCard({
  person,
  index,
  onUpdate,
  onDelete,
  onEnrollFace,
  onRegisterBio,
}: PersonnelCardProps) {
  const hasFace = Boolean(person.faceTemplate);
  const hasBio = Boolean(person.biometricKeyId);

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-3.5 text-sm shadow-xs transition-colors hover:border-primary/40">
      {/* سطر اول: مشخصات هویتی و پرسنلی */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <Label className="text-xs font-semibold flex items-center gap-1">
            <CreditCard className="size-3.5 text-primary" />
            کد پرسنلی *
          </Label>
          <Input
            value={person.personnelCode || ""}
            placeholder={`مثال: 100${index + 1}`}
            onChange={(e) => onUpdate(person.id, { personnelCode: e.target.value })}
            maxLength={25}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold flex items-center gap-1">
            <UserCheck className="size-3.5 text-primary" />
            کد ملی (۱۰ رقم) *
          </Label>
          <Input
            value={person.nationalId || ""}
            placeholder="مثال: 0012345678"
            onChange={(e) => onUpdate(person.id, { nationalId: e.target.value })}
            maxLength={10}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">نام و نام خانوادگی *</Label>
          <Input
            value={person.name}
            onChange={(e) => onUpdate(person.id, { name: e.target.value })}
            maxLength={60}
            className="mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">سمت سازمانی / شغل *</Label>
          <Input
            value={person.position}
            onChange={(e) => onUpdate(person.id, { position: e.target.value })}
            maxLength={60}
            className="mt-1 h-8 text-xs"
          />
        </div>
      </div>

      {/* سطر دوم: نوع نقش و دسترسی‌ها */}
      <div className="grid gap-3 sm:grid-cols-4 items-end pt-1">
        <div>
          <Label className="text-xs font-semibold">سطح دسترسی</Label>
          <select
            value={
              person.roleType ||
              (person.canSign ? (person.canRequestPermit ? "both" : "approver") : "requester")
            }
            onChange={(e) => {
              const rType = e.target.value as PersonnelRoleType;
              onUpdate(person.id, {
                roleType: rType,
                canRequestPermit: rType === "requester" || rType === "both" || rType === "admin",
                canSign: rType === "approver" || rType === "both" || rType === "admin",
              });
            }}
            className="w-full mt-1 h-8 rounded-md border border-input bg-background px-2 text-xs font-medium"
          >
            <option value="both">درخواست‌دهنده و صاحب امضا</option>
            <option value="approver">صرفاً تاییدکننده و صاحب امضا</option>
            <option value="requester">صرفاً متقاضی ثبت پرمیت</option>
            <option value="admin">مدیر ارشد (تمام دسترسی‌ها)</option>
          </select>
        </div>

        <div>
          <Label className="text-xs font-semibold">نام کاربری اختیاری</Label>
          <Input
            value={person.username || ""}
            placeholder="مثلاً کد پرسنلی"
            onChange={(e) => onUpdate(person.id, { username: e.target.value })}
            maxLength={40}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">کلمه عبور ورود</Label>
          <Input
            type="password"
            value={person.password || ""}
            placeholder="پیش‌فرض: 123"
            onChange={(e) => onUpdate(person.id, { password: e.target.value })}
            maxLength={40}
            className="font-mono mt-1 h-8 text-xs"
          />
        </div>

        <div>
          <Label className="text-xs font-semibold">شماره همراه (OTP)</Label>
          <Input
            value={person.phone || person.messengerTarget || ""}
            placeholder="09123456789"
            onChange={(e) =>
              onUpdate(person.id, {
                phone: e.target.value,
                messengerTarget: e.target.value,
              })
            }
            maxLength={30}
            className="font-mono dir-ltr text-right mt-1 h-8 text-xs"
          />
        </div>
      </div>

      {/* سطر سوم: گزینه‌های بیومتریک، وب‌کم، پیام‌رسان و حذف */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={hasFace ? "outline" : "secondary"}
            onClick={() => onEnrollFace(person, index)}
            className="gap-1 text-xs h-7 px-2"
          >
            <ScanFace
              className={`size-3.5 ${hasFace ? "text-cyan-500" : "text-muted-foreground"}`}
            />
            {hasFace ? "اثر چهره ثبت شده ✓" : "ثبت چهره وب‌کم"}
          </Button>

          <Button
            type="button"
            size="sm"
            variant={hasBio ? "outline" : "secondary"}
            onClick={() => onRegisterBio(person, index)}
            className="gap-1 text-xs h-7 px-2"
          >
            <Fingerprint
              className={`size-3.5 ${hasBio ? "text-emerald-500" : "text-muted-foreground"}`}
            />
            {hasBio ? "اثر انگشت فعال ✓" : "ثبت اثر انگشت"}
          </Button>

          {person.canSign && (
            <Badge
              variant="outline"
              className="text-[10px] bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
            >
              صاحب امضا
            </Badge>
          )}
          {person.canRequestPermit && (
            <Badge
              variant="outline"
              className="text-[10px] bg-blue-500/10 text-blue-600 border-blue-500/30"
            >
              متقاضی پرمیت
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground text-[11px]">پیام‌رسان:</span>
            <select
              value={person.preferredMessenger || "eitaa"}
              onChange={(e) =>
                onUpdate(person.id, {
                  preferredMessenger: e.target.value as MessengerChannel,
                })
              }
              className="h-7 rounded-md border border-input bg-background px-1.5 text-xs"
            >
              <option value="eitaa">ایتا</option>
              <option value="bale">بله</option>
              <option value="whatsapp">واتساپ</option>
              <option value="sms">SMS</option>
            </select>
          </div>

          <Button
            size="sm"
            variant="ghost"
            type="button"
            onClick={() => onDelete(person.id)}
            className="text-destructive hover:bg-destructive/10 text-xs h-7 px-2 gap-1"
          >
            <Trash2 className="size-3" />
            حذف
          </Button>
        </div>
      </div>
    </div>
  );
});

/* =========================================================================
   مؤلفه ردیف گردش کار با React.memo
   ========================================================================= */
interface WorkflowStepCardProps {
  step: WorkflowStep;
  index: number;
  total: number;
  onUpdate: (id: string, patch: Partial<WorkflowStep>) => void;
  onMove: (index: number, dir: -1 | 1) => void;
  onDelete: (id: string) => void;
}

const WorkflowStepCard = React.memo(function WorkflowStepCard({
  step,
  index,
  total,
  onUpdate,
  onMove,
  onDelete,
}: WorkflowStepCardProps) {
  return (
    <div className="space-y-3 rounded-lg border border-border bg-card p-3 shadow-xs">
      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <Label className="text-xs">عنوان مرحله</Label>
          <Input
            value={step.title}
            onChange={(e) => onUpdate(step.id, { title: e.target.value })}
            maxLength={120}
            className="h-8 text-xs mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">سمت تاییدکننده</Label>
          <Input
            value={step.roleTitle}
            onChange={(e) => onUpdate(step.id, { roleTitle: e.target.value })}
            maxLength={120}
            className="h-8 text-xs mt-1"
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <label className="flex items-center gap-1.5 cursor-pointer">
          <Checkbox
            checked={Boolean(step.onlyIfLoto)}
            onCheckedChange={(v) => onUpdate(step.id, { onlyIfLoto: Boolean(v) })}
          />
          فقط وقتی مجوز LOTO دارد
        </label>
        <span className="text-muted-foreground">فقط برای انواع:</span>
        {PERMIT_TYPES.map((t) => (
          <label key={t.id} className="flex items-center gap-1.5 cursor-pointer">
            <Checkbox
              checked={step.onlyForTypes.includes(t.id)}
              onCheckedChange={(v) =>
                onUpdate(step.id, {
                  onlyForTypes: v
                    ? [...step.onlyForTypes, t.id]
                    : step.onlyForTypes.filter((x) => x !== t.id),
                })
              }
            />
            {t.short}
          </label>
        ))}
        <span className="text-muted-foreground">(خالی = همه انواع)</span>
      </div>
      <div className="flex items-center justify-between pt-1 border-t border-border/50">
        <div className="flex gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            className="h-7 text-xs px-2"
          >
            بالا
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            className="h-7 text-xs px-2"
          >
            پایین
          </Button>
        </div>
        <Button
          size="sm"
          variant="ghost"
          onClick={() => onDelete(step.id)}
          className="text-destructive hover:bg-destructive/10 h-7 text-xs px-2 gap-1"
        >
          <Trash2 className="size-3.5" />
          حذف مرحله
        </Button>
      </div>
    </div>
  );
});

/* =========================================================================
   صفحه اصلی تنظیمات
   ========================================================================= */
function SettingsPage() {
  const { db, ready, updateSettings, replaceDb, sync, runSync } = usePtwDb();
  const [s, setS] = useState<Settings>(db.settings);
  const [activeTab, setActiveTab] = useState("general");
  const [newUnit, setNewUnit] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const personnelImportRef = useRef<HTMLInputElement>(null);
  const [prefs, setPrefs] = useState<SyncPrefs>(DEFAULT_SYNC_PREFS);
  const [supported, setSupported] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [n8nModalOpen, setN8nModalOpen] = useState(false);

  // جستجو و صفحه‌بندی پرسنل
  const [personnelSearch, setPersonnelSearch] = useState("");
  const deferredPersonnelSearch = useDeferredValue(personnelSearch);
  const [personnelPage, setPersonnelPage] = useState(1);
  const PERSONNEL_PAGE_SIZE = 10;

  // وضعیت وب‌کم و ثبت چهره پرسنل
  const [faceModalOpen, setFaceModalOpen] = useState(false);
  const [personToEnroll, setPersonToEnroll] = useState<Person | undefined>(undefined);
  const [enrollPersonId, setEnrollPersonId] = useState<string>("");

  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    if (ready && !initialized) {
      setS(db.settings);
      setInitialized(true);
    }
  }, [ready, initialized, db.settings]);

  useEffect(() => {
    setSupported(isSyncSupported());
    setPrefs(loadSyncPrefs());
    void getSharedHandle().then((h) => {
      if (h) setPrefs((p) => ({ ...p, fileName: h.name }));
    });
  }, []);

  const handleDownloadTemplate = useCallback(() => {
    const csvContent = generatePersonnelTemplateCsv();
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "ptw-personnel-template.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    toast.success("قالب اکسل/CSV نمونه پرسنل دریافت شد.");
  }, []);

  const handleExportPersonnel = useCallback(() => {
    exportPersonnelToCsv(s.people || []);
    toast.success("فایل اکسل/CSV پرسنل صادر شد.");
  }, [s.people]);

  const handleImportPersonnel = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const imported = parsePersonnelImportFile(text);
        if (imported.length === 0) {
          toast.error("هیچ پرسنل معتبری در فایل یافت نشد.");
          return;
        }
        setS((prev) => ({
          ...prev,
          people: [...(prev.people || []), ...imported],
        }));
        toast.success(`${imported.length} نفر پرسنل با موفقیت به لیست افزوده شدند.`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        toast.error("خطا در پردازش فایل: " + (msg || ""));
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }, []);

  const handleRegisterBiometricsForPerson = useCallback(async (person: Person) => {
    if (!person) return;
    const res = await registerBiometricCredential(person);
    if (res.success && res.credentialId) {
      setS((prev) => ({
        ...prev,
        people: (prev.people || []).map((p) =>
          p.id === person.id
            ? {
                ...p,
                biometricKeyId: res.credentialId,
                biometricEnrolledAt: new Date().toISOString(),
              }
            : p,
        ),
      }));
      toast.success(`اثر انگشت برای «${person.name}» ثبت شد.`);
    } else {
      toast.error(res.error || "خطا در ثبت اثر انگشت");
    }
  }, []);

  const handleStartFaceEnroll = useCallback((person: Person) => {
    if (!person) return;
    setPersonToEnroll(person);
    setEnrollPersonId(person.id);
    setFaceModalOpen(true);
  }, []);

  const handleFaceEnrollDone = useCallback(
    (template: string) => {
      if (!enrollPersonId) return;
      setS((prev) => ({
        ...prev,
        people: (prev.people || []).map((p) =>
          p.id === enrollPersonId
            ? {
                ...p,
                faceTemplate: template,
                faceEnrolledAt: new Date().toISOString(),
              }
            : p,
        ),
      }));
      toast.success("الگوی چهره با موفقیت ذخیره شد");
    },
    [enrollPersonId],
  );

  const patchPrefs = useCallback((patch: Partial<SyncPrefs>) => {
    const next = { ...loadSyncPrefs(), ...patch };
    saveSyncPrefs(next);
    setPrefs(next);
  }, []);

  const connect = useCallback(
    async (create: boolean) => {
      try {
        const handle = await pickSharedFile(create);
        patchPrefs({ fileName: handle.name });
        await runSync(false);
        toast.success("فایل اشتراکی متصل شد و همگام‌سازی انجام گرفت");
      } catch (e) {
        const msg = (e as Error).message;
        if (!/abort/i.test(msg)) toast.error(msg || "اتصال به فایل اشتراکی ناموفق بود");
      }
    },
    [patchPrefs, runSync],
  );

  const updatePerson = useCallback((id: string, patch: Partial<Person>) => {
    setS((prev) => ({
      ...prev,
      people: (prev.people || []).map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  }, []);

  const deletePerson = useCallback((id: string) => {
    setS((prev) => ({
      ...prev,
      people: (prev.people || []).filter((p) => p.id !== id),
    }));
  }, []);

  const patchStep = useCallback((id: string, patch: Partial<WorkflowStep>) => {
    setS((prev) => ({
      ...prev,
      workflow: prev.workflow.map((w) => (w.id === id ? { ...w, ...patch } : w)),
    }));
  }, []);

  const moveStep = useCallback((index: number, dir: -1 | 1) => {
    setS((prev) => {
      const w = [...prev.workflow];
      const j = index + dir;
      if (j < 0 || j >= w.length) return prev;
      [w[index], w[j]] = [w[j], w[index]];
      return { ...prev, workflow: w };
    });
  }, []);

  const deleteStep = useCallback((id: string) => {
    setS((prev) => ({
      ...prev,
      workflow: prev.workflow.filter((w) => w.id !== id),
    }));
  }, []);

  // فیلتر و صفحه‌بندی پرسنل
  const allPeople = useMemo(() => s.people || [], [s.people]);
  const filteredPeople = useMemo(() => {
    const q = deferredPersonnelSearch.trim().toLowerCase();
    if (!q) return allPeople;
    return allPeople.filter((p) => {
      const text =
        `${p.name || ""} ${p.personnelCode || ""} ${p.nationalId || ""} ${p.position || ""} ${p.username || ""} ${p.phone || ""}`.toLowerCase();
      return text.includes(q);
    });
  }, [allPeople, deferredPersonnelSearch]);

  const totalPersonnelPages = Math.max(1, Math.ceil(filteredPeople.length / PERSONNEL_PAGE_SIZE));
  const currentPersonnelPage = Math.min(personnelPage, totalPersonnelPages);
  const pagedPeople = useMemo(() => {
    const start = (currentPersonnelPage - 1) * PERSONNEL_PAGE_SIZE;
    return filteredPeople.slice(start, start + PERSONNEL_PAGE_SIZE);
  }, [filteredPeople, currentPersonnelPage]);

  return (
    <div className="space-y-4 pb-16">
      {/* هدر صفحه و دکمه ذخیره */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Layers className="size-6 text-primary" />
            تنظیمات سامانه مجوز کار
          </h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            پیکربندی هویت سازمان، سطوح دسترسی پرسنل، امنیت ورود و گردش تاییدات.
          </p>
        </div>
        <Button
          size="sm"
          className="gap-1.5 font-bold shadow-sm"
          onClick={() => {
            updateSettings(s);
            toast.success("تنظیمات با موفقیت ذخیره شد");
          }}
        >
          <Save className="size-4" />
          ذخیره تنظیمات
        </Button>
      </div>

      {/* ناوبری تب‌ها جهت جلوگیری از بارگذاری یکباره صدها عنصر DOM */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-3 sm:grid-cols-6 h-auto p-1 gap-1 bg-muted/60">
          <TabsTrigger value="general" className="gap-1.5 text-xs py-2">
            <Building2 className="size-3.5" />
            سازمان و واحدها
          </TabsTrigger>
          <TabsTrigger value="personnel" className="gap-1.5 text-xs py-2">
            <Users className="size-3.5" />
            پرسنل ({fa(allPeople.length)})
          </TabsTrigger>
          <TabsTrigger value="auth" className="gap-1.5 text-xs py-2">
            <Lock className="size-3.5" />
            امنیت ورود
          </TabsTrigger>
          <TabsTrigger value="workflow" className="gap-1.5 text-xs py-2">
            <Workflow className="size-3.5" />
            گردش کار ({fa(s.workflow?.length || 0)})
          </TabsTrigger>
          <TabsTrigger value="integrations" className="gap-1.5 text-xs py-2">
            <Zap className="size-3.5" />
            OTP و n8n
          </TabsTrigger>
          <TabsTrigger value="sync" className="gap-1.5 text-xs py-2">
            <Share2 className="size-3.5" />
            فایل اشتراکی
          </TabsTrigger>
        </TabsList>

        {/* -------------------- تب ۱: سازمان و واحدها -------------------- */}
        <TabsContent value="general" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Building2 className="size-4 text-primary" />
                اطلاعات سازمان و کاربر جاری
              </CardTitle>
              <CardDescription className="text-xs">
                مشخصات اصلی شرکت و سمت کاربری که در حال کار با سیستم است.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3.5 sm:grid-cols-2">
              <div>
                <Label className="text-xs">نام شرکت</Label>
                <Input
                  value={s.companyName}
                  onChange={(e) => setS({ ...s, companyName: e.target.value })}
                  maxLength={120}
                  className="mt-1 h-9 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs">نام کارخانه / سایت</Label>
                <Input
                  value={s.plantName}
                  onChange={(e) => setS({ ...s, plantName: e.target.value })}
                  maxLength={120}
                  className="mt-1 h-9 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs">نام کاربر جاری (ثبت‌کننده رویدادها)</Label>
                <Input
                  value={s.currentUser.name}
                  onChange={(e) =>
                    setS({ ...s, currentUser: { ...s.currentUser, name: e.target.value } })
                  }
                  maxLength={80}
                  className="mt-1 h-9 text-xs"
                />
              </div>
              <div>
                <Label className="text-xs">سمت کاربر جاری</Label>
                <Input
                  value={s.currentUser.position}
                  onChange={(e) =>
                    setS({ ...s, currentUser: { ...s.currentUser, position: e.target.value } })
                  }
                  maxLength={80}
                  className="mt-1 h-9 text-xs"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">واحدها و خطوط تولید</CardTitle>
              <CardDescription className="text-xs">
                لیست واحدهای عملیاتی جهت انتخاب در زمان صدور مجوز کار.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {s.units.map((u) => (
                  <span
                    key={u}
                    className="flex items-center gap-1.5 rounded-md border border-border bg-muted/30 px-2.5 py-1 text-xs"
                  >
                    {u}
                    <button
                      type="button"
                      onClick={() => setS({ ...s, units: s.units.filter((x) => x !== u) })}
                      className="text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2 max-w-md">
                <Input
                  value={newUnit}
                  onChange={(e) => setNewUnit(e.target.value)}
                  placeholder="افزودن واحد جدید (مثلاً: واحد تعمیرات)"
                  maxLength={80}
                  className="h-9 text-xs"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (!newUnit.trim()) return;
                      setS({ ...s, units: [...s.units, newUnit.trim()] });
                      setNewUnit("");
                    }
                  }}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (!newUnit.trim()) return;
                    setS({ ...s, units: [...s.units, newUnit.trim()] });
                    setNewUnit("");
                  }}
                  className="h-9 px-3"
                >
                  <Plus className="size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* -------------------- تب ۲: پرسنل و دسترسی‌ها -------------------- */}
        <TabsContent value="personnel" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <CardTitle className="flex items-center gap-2 text-base font-bold">
                    <Users className="size-5 text-primary" />
                    فهرست پرسنل مجاز و صاحبان امضا
                  </CardTitle>
                  <CardDescription className="text-xs">
                    مجموع {fa(allPeople.length)} نفر در سامانه تعریف شده است.
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadTemplate}
                    className="gap-1 text-xs h-8 text-muted-foreground hover:text-foreground"
                    title="دانلود فایل نمونه اکسل CSV"
                  >
                    <FileSpreadsheet className="size-3.5 text-emerald-600" />
                    قالب نمونه اکسل
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleExportPersonnel}
                    className="gap-1 text-xs h-8"
                  >
                    <Download className="size-3.5" />
                    خروجی CSV
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => personnelImportRef.current?.click()}
                    className="gap-1 text-xs h-8 font-bold"
                  >
                    <Upload className="size-3.5 text-primary" />
                    بارگذاری از فایل
                  </Button>
                  <input
                    ref={personnelImportRef}
                    type="file"
                    accept=".csv,.txt,.json"
                    className="hidden"
                    onChange={handleImportPersonnel}
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      const newId = uid();
                      const newPerson: Person = {
                        id: newId,
                        personnelCode: `100${(s.people?.length || 0) + 1}`,
                        nationalId: `001234567${(s.people?.length || 0) + 1}`,
                        name: "پرسنل جدید",
                        position: "کارشناس ایمنی",
                        roleType: "both",
                        canRequestPermit: true,
                        canSign: true,
                        phone: "09123456789",
                        username: "",
                        password: "123",
                        pin: "",
                        preferredMessenger: "eitaa",
                      };
                      setS({
                        ...s,
                        people: [newPerson, ...(s.people || [])],
                      });
                      setPersonnelPage(1);
                      toast.success("پرسنل جدید اضافه شد");
                    }}
                    className="gap-1 text-xs h-8 font-bold"
                  >
                    <Plus className="size-3.5" />
                    افزودن پرسنل
                  </Button>
                </div>
              </div>

              {/* نوار جستجوی سریع در پرسنل */}
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute right-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={personnelSearch}
                  onChange={(e) => {
                    setPersonnelSearch(e.target.value);
                    setPersonnelPage(1);
                  }}
                  placeholder="جستجو در نام، کد پرسنلی، کد ملی، سمت، نام کاربری یا شماره همراه…"
                  className="pr-9 h-8 text-xs bg-background"
                />
              </div>
            </CardHeader>

            <CardContent className="space-y-3">
              {filteredPeople.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground">
                  موردی مطابق عبارت جستجو یافت نشد.
                </div>
              ) : (
                pagedPeople.map((person, idx) => (
                  <PersonnelCard
                    key={person.id || idx}
                    person={person}
                    index={(currentPersonnelPage - 1) * PERSONNEL_PAGE_SIZE + idx}
                    onUpdate={updatePerson}
                    onDelete={deletePerson}
                    onEnrollFace={handleStartFaceEnroll}
                    onRegisterBio={handleRegisterBiometricsForPerson}
                  />
                ))
              )}

              {/* صفحه‌بندی پرسنل */}
              {totalPersonnelPages > 1 && (
                <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <div>
                    صفحه {fa(currentPersonnelPage)} از {fa(totalPersonnelPages)} (
                    {fa(filteredPeople.length)} نفر)
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPersonnelPage((p) => Math.max(1, p - 1))}
                      disabled={currentPersonnelPage <= 1}
                      className="h-7 text-xs px-2 gap-1"
                    >
                      <ChevronRight className="size-3" />
                      قبلی
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPersonnelPage((p) => Math.min(totalPersonnelPages, p + 1))}
                      disabled={currentPersonnelPage >= totalPersonnelPages}
                      className="h-7 text-xs px-2 gap-1"
                    >
                      بعدی
                      <ChevronLeft className="size-3" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* -------------------- تب ۳: امنیت ورود و بیومتریک -------------------- */}
        <TabsContent value="auth" className="space-y-4 mt-0">
          <Card className="border-primary/40 bg-gradient-to-r from-primary/5 via-card to-background shadow-xs">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base font-bold text-foreground">
                  <Lock className="size-5 text-primary" />
                  تنظیمات احراز هویت و امنیت ورود به سامانه PTW
                </CardTitle>
                <Badge variant="outline" className="border-primary/40 text-primary bg-primary/10">
                  احراز هویت سازمانی
                </Badge>
              </div>
              <CardDescription className="text-xs">
                پیکربندی گیت‌کیپر امنیتی، ورود با اثر انگشت و اسکن چهره وب‌کم
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/20">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground">
                      الزام ورود قبل از اجرای برنامه
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      نمایش صفحه ورود قبل از دسترسی به منوها
                    </div>
                  </div>
                  <Switch
                    checked={s.authConfig?.requireLogin !== false}
                    onCheckedChange={(checked) =>
                      setS({
                        ...s,
                        authConfig: {
                          ...(s.authConfig || {
                            requireLogin: true,
                            enableBiometrics: true,
                            enableFaceRecognition: true,
                            faceMatchThreshold: 65,
                          }),
                          requireLogin: checked,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/20">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground flex items-center gap-1">
                      <Fingerprint className="size-3.5 text-emerald-500" />
                      ورود با اثر انگشت (موبایل و حسگر)
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      احراز هویت سریع با اثر انگشت
                    </div>
                  </div>
                  <Switch
                    checked={s.authConfig?.enableBiometrics ?? true}
                    onCheckedChange={(checked) =>
                      setS({
                        ...s,
                        authConfig: {
                          ...(s.authConfig || {
                            requireLogin: true,
                            enableBiometrics: true,
                            enableFaceRecognition: true,
                            faceMatchThreshold: 65,
                          }),
                          enableBiometrics: checked,
                        },
                      })
                    }
                  />
                </div>

                <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/20">
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-foreground flex items-center gap-1">
                      <ScanFace className="size-3.5 text-cyan-500" />
                      تشخیص چهره وب‌کم (ویندوز)
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      ورود هوشمند با اسکن چهره
                    </div>
                  </div>
                  <Switch
                    checked={s.authConfig?.enableFaceRecognition ?? true}
                    onCheckedChange={(checked) =>
                      setS({
                        ...s,
                        authConfig: {
                          ...(s.authConfig || {
                            requireLogin: true,
                            enableBiometrics: true,
                            enableFaceRecognition: true,
                            faceMatchThreshold: 65,
                          }),
                          enableFaceRecognition: checked,
                        },
                      })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* -------------------- تب ۴: گردش کار و مدت زمان اعتبار -------------------- */}
        <TabsContent value="workflow" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Workflow className="size-4 text-primary" />
                  مراحل گردش تایید و امضای مجوزها
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setS({
                      ...s,
                      workflow: [
                        ...s.workflow,
                        {
                          id: uid(),
                          title: "مرحله جدید",
                          roleTitle: "سمت تاییدکننده",
                          required: true,
                          onlyForTypes: [],
                        },
                      ],
                    })
                  }
                  className="gap-1.5 text-xs h-8"
                >
                  <Plus className="size-3.5" />
                  افزودن مرحله
                </Button>
              </div>
              <CardDescription className="text-xs">
                تعریف ترتیب امضاهای موردنیاز برای صدور هر پرمیت
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {s.workflow.map((w, i) => (
                <WorkflowStepCard
                  key={w.id}
                  step={w}
                  index={i}
                  total={s.workflow.length}
                  onUpdate={patchStep}
                  onMove={moveStep}
                  onDelete={deleteStep}
                />
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">مدت اعتبار پیش‌فرض (ساعت)</CardTitle>
              <CardDescription className="text-xs">
                مدت زمان اعتبار اولیه مجوزها بر حسب ساعت پس از صدور
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-4">
              {PERMIT_TYPES.map((t) => (
                <div key={t.id}>
                  <Label className="text-xs">{t.short}</Label>
                  <Input
                    type="number"
                    min={1}
                    max={72}
                    value={s.defaultDurationHours[t.id as PermitTypeId]}
                    onChange={(e) =>
                      setS({
                        ...s,
                        defaultDurationHours: {
                          ...s.defaultDurationHours,
                          [t.id]: Number(e.target.value) || 8,
                        },
                      })
                    }
                    className="h-8 text-xs font-mono mt-1"
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* -------------------- تب ۵: OTP و اتصالات n8n / sms.ir -------------------- */}
        <TabsContent value="integrations" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="size-5 text-emerald-600" />
                تنظیمات سامانه احراز هویت پیام‌رسانی (OTP)
              </CardTitle>
              <CardDescription className="text-xs">
                ارسال کد تایید چندرقمی هنگام امضای مجوز کار جهت تایید هویت نهایی
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-border p-3 bg-muted/20">
                <div>
                  <div className="text-xs font-bold">الزام ارسال کد تایید OTP هنگام ثبت امضا</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    امضاکننده برای نهایی‌سازی امضا باید کد ارسال‌شده به پیام‌رسان را وارد نماید.
                  </div>
                </div>
                <Switch
                  checked={s.otpConfig?.enabled ?? false}
                  onCheckedChange={(checked) =>
                    setS({
                      ...s,
                      otpConfig: {
                        ...(s.otpConfig || {
                          enabled: false,
                          defaultMessenger: "eitaa",
                          codeLength: 5,
                          expireSeconds: 120,
                        }),
                        enabled: checked,
                      },
                    })
                  }
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <Label className="text-xs font-semibold">پیام‌رسان پیش‌فرض</Label>
                  <select
                    value={s.otpConfig?.defaultMessenger || "eitaa"}
                    onChange={(e) =>
                      setS({
                        ...s,
                        otpConfig: {
                          ...(s.otpConfig || {
                            enabled: false,
                            defaultMessenger: "eitaa",
                            codeLength: 5,
                            expireSeconds: 120,
                          }),
                          defaultMessenger: e.target.value as MessengerChannel,
                        },
                      })
                    }
                    className="w-full mt-1 h-8 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    <option value="eitaa">پیام‌رسان ایتا (Eitaa)</option>
                    <option value="bale">پیام‌رسان بله (Bale)</option>
                    <option value="whatsapp">واتساپ (WhatsApp)</option>
                    <option value="telegram">تلگرام (Telegram)</option>
                    <option value="sms">سامانه پیامکی SMS</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-semibold">تعداد ارقام کد OTP</Label>
                  <select
                    value={s.otpConfig?.codeLength || 5}
                    onChange={(e) =>
                      setS({
                        ...s,
                        otpConfig: {
                          ...(s.otpConfig || {
                            enabled: false,
                            defaultMessenger: "eitaa",
                            codeLength: 5,
                            expireSeconds: 120,
                          }),
                          codeLength: Number(e.target.value),
                        },
                      })
                    }
                    className="w-full mt-1 h-8 rounded-md border border-input bg-background px-2 text-xs font-mono"
                  >
                    <option value={4}>۴ رقمی</option>
                    <option value={5}>۵ رقمی (استاندارد)</option>
                    <option value={6}>۶ رقمی (حداکثر امنیت)</option>
                  </select>
                </div>

                <div>
                  <Label className="text-xs font-semibold">مدت زمان اعتبار (ثانیه)</Label>
                  <Input
                    type="number"
                    value={s.otpConfig?.expireSeconds || 120}
                    onChange={(e) =>
                      setS({
                        ...s,
                        otpConfig: {
                          ...(s.otpConfig || {
                            enabled: false,
                            defaultMessenger: "eitaa",
                            codeLength: 5,
                            expireSeconds: 120,
                          }),
                          expireSeconds: Number(e.target.value) || 120,
                        },
                      })
                    }
                    className="mt-1 font-mono h-8 text-xs"
                    min={30}
                    max={600}
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold">
                  آدرس وب‌هوک ارسال خودکار (Webhook URL اختیاری)
                </Label>
                <Input
                  value={s.otpConfig?.webhookUrl || ""}
                  onChange={(e) =>
                    setS({
                      ...s,
                      otpConfig: {
                        ...(s.otpConfig || {
                          enabled: false,
                          defaultMessenger: "eitaa",
                          codeLength: 5,
                          expireSeconds: 120,
                        }),
                        webhookUrl: e.target.value,
                      },
                    })
                  }
                  placeholder="https://api.example.com/send-otp (جهت اتصال مستقیم به ربات ایتا/بله یا پنل SMS)"
                  className="mt-1 font-mono text-xs dir-ltr text-right h-8"
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/30">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="text-base flex items-center gap-2">
                  <Workflow className="size-5 text-primary" />
                  اتصال هوشمند به n8n و سامانه پیامک sms.ir
                </CardTitle>
                <Button
                  onClick={() => setN8nModalOpen(true)}
                  variant="default"
                  size="sm"
                  className="gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground font-bold shadow-xs text-xs h-8"
                >
                  <Zap className="size-3.5" />
                  قالب آماده n8n و تنظیمات
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <div className="space-y-1.5 rounded-lg border border-border p-3 bg-muted/20">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                      <Smartphone className="size-4 text-blue-500" />
                      سامانه پیامک رسمی sms.ir
                    </Label>
                    <Switch
                      checked={Boolean(s.smsIr?.enabled)}
                      onCheckedChange={(v) =>
                        setS({
                          ...s,
                          smsIr: {
                            ...(s.smsIr || {
                              enabled: false,
                              apiKey: "",
                              lineNumber: "",
                              sendMode: "verify_pattern",
                              templateId: "",
                              parameterNameOtp: "CODE",
                              parameterNamePermit: "NUMBER",
                              parameterNameSigner: "NAME",
                              parameterNameRole: "ROLE",
                              parameterNameLink: "LINK",
                            }),
                            enabled: v,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1 pt-1">
                    <Label className="text-[11px] text-muted-foreground">
                      کلید API سامانه sms.ir (x-api-key)
                    </Label>
                    <Input
                      type="password"
                      value={s.smsIr?.apiKey || ""}
                      onChange={(e) =>
                        setS({
                          ...s,
                          smsIr: {
                            ...(s.smsIr || {
                              enabled: true,
                              apiKey: "",
                              lineNumber: "",
                              sendMode: "verify_pattern",
                              templateId: "",
                            }),
                            apiKey: e.target.value,
                          },
                        })
                      }
                      placeholder="کلید API دریافت شده از پنل sms.ir"
                      className="font-mono text-xs dir-ltr text-center h-8"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 rounded-lg border border-border p-3 bg-muted/20">
                  <Label className="text-xs font-bold flex items-center gap-1.5 text-foreground">
                    <Workflow className="size-4 text-primary" />
                    آدرس وب‌هوک شنونده رویدادها در n8n
                  </Label>
                  <Input
                    value={s.n8nWebhookUrl || ""}
                    onChange={(e) => setS({ ...s, n8nWebhookUrl: e.target.value })}
                    placeholder="https://n8n.your-company.com/webhook/ptw-permit-status-changed"
                    className="font-mono text-xs dir-ltr text-right h-8"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    آدرس وب‌هوک گره اول در تمپلیت n8n
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* -------------------- تب ۶: فایل اشتراکی و پشتیبان‌گیری -------------------- */}
        <TabsContent value="sync" className="space-y-4 mt-0">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">
                فایل اشتراکی پرمیت‌ها (کار هم‌زمان چند کاربر در شبکه)
              </CardTitle>
              <CardDescription className="text-xs">
                یک فایل واحد روی درایو شبکه بسازید تا تمام کلاینت‌ها به آن متصل شوند.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!supported && (
                <p className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs text-destructive">
                  مرورگر فعلی از اتصال مستقیم به فایل پشتیبانی نمی‌کند. لطفاً از Google Chrome یا
                  Microsoft Edge یا نسخه ویندوز برنامه استفاده کنید.
                </p>
              )}

              <div className="rounded-md border border-border p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    وضعیت اتصال:{" "}
                    {prefs.fileName ? (
                      <span className="font-semibold text-primary">متصل به «{prefs.fileName}»</span>
                    ) : (
                      <span className="text-muted-foreground">متصل نیست</span>
                    )}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {sync.lastSyncAt
                      ? `آخرین همگام‌سازی: ${toJalaliDateTime(sync.lastSyncAt)}`
                      : "هنوز همگام‌سازی نشده"}
                  </span>
                </div>
                {sync.error && <p className="mt-1 text-xs text-destructive">خطا: {sync.error}</p>}
              </div>

              <div>
                <Label className="text-xs">مسیر فایل اشتراکی (یادداشت برای سایر کاربران)</Label>
                <Input
                  dir="ltr"
                  value={prefs.hintPath}
                  placeholder="\\\\server\\HSE\\PTW\\ptw-shared.json"
                  onChange={(e) => patchPrefs({ hintPath: e.target.value })}
                  maxLength={260}
                  className="mt-1 h-8 text-xs"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!supported}
                  onClick={() => connect(true)}
                  className="gap-1 text-xs h-8"
                >
                  <Link2 className="size-3.5" />
                  ساخت فایل اشتراکی جدید
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!supported}
                  onClick={() => connect(false)}
                  className="gap-1 text-xs h-8"
                >
                  <FolderOpen className="size-3.5" />
                  اتصال به فایل موجود
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!prefs.fileName || sync.busy}
                  onClick={async () => {
                    await runSync(false);
                    toast.success("همگام‌سازی انجام شد");
                  }}
                  className="gap-1 text-xs h-8"
                >
                  <RefreshCw className={`size-3.5 ${sync.busy ? "animate-spin" : ""}`} />
                  همگام‌سازی فوری
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={!prefs.fileName}
                  onClick={async () => {
                    await forgetSharedFile();
                    patchPrefs({ fileName: null });
                    toast.success("اتصال فایل اشتراکی قطع شد");
                  }}
                  className="text-destructive hover:bg-destructive/10 text-xs h-8 gap-1"
                >
                  <Unlink className="size-3.5" />
                  قطع اتصال
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-6 border-t border-border pt-3">
                <label className="flex items-center gap-2 text-xs cursor-pointer">
                  <Switch
                    checked={prefs.auto}
                    onCheckedChange={(v) => patchPrefs({ auto: Boolean(v) })}
                  />
                  همگام‌سازی خودکار در پس‌زمینه
                </label>
                <div className="flex items-center gap-2 text-xs">
                  <Label className="text-xs">فاصله (ثانیه):</Label>
                  <Input
                    type="number"
                    min={5}
                    max={300}
                    className="w-20 h-7 text-xs font-mono"
                    value={prefs.intervalSec}
                    onChange={(e) =>
                      patchPrefs({ intervalSec: Math.max(5, Number(e.target.value) || 15) })
                    }
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">پشتیبان‌گیری و انتقال داده‌ها</CardTitle>
              <CardDescription className="text-xs">
                خروجی گرفتن و بازیابی کامل اطلاعات پایگاه داده به صورت فایل JSON
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => exportDb(db)}
                  className="gap-1 text-xs h-8"
                >
                  <Download className="size-3.5" />
                  دریافت فایل پشتیبان کامل
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileRef.current?.click()}
                  className="gap-1 text-xs h-8"
                >
                  <Upload className="size-3.5" />
                  بارگذاری فایل پشتیبان
                </Button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const next = await importDbFromFile(file);
                      replaceDb(next);
                      toast.success("بایگانی با موفقیت بازیابی شد");
                    } catch (err) {
                      toast.error((err as Error).message);
                    }
                    e.target.value = "";
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="border-primary/30 bg-primary/5">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Info className="size-4 text-primary" />
                  درباره نرم‌افزار و نسخه‌ها
                </span>
                <span className="text-xs font-mono font-semibold text-primary">v1.3.2</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                جهت مشاهده اطلاعات سیستم و لینک‌های مستقیم دانلود فایل نصبی اندروید (APK) و ویندوز
                (EXE/MSI)، روی دکمه زیر کلیک نمایید.
              </p>
              <Button onClick={() => setAboutOpen(true)} size="sm" className="gap-1.5 text-xs h-8">
                <Info className="size-3.5" />
                مشاهده اطلاعات و دانلود نسخه‌ها
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* مودال‌ها */}
      <AboutModal open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <N8nIntegrationModal
        open={n8nModalOpen}
        onClose={() => setN8nModalOpen(false)}
        settings={s}
        onUpdateSettings={setS}
      />

      {faceModalOpen && (
        <FaceScannerModal
          open={faceModalOpen}
          mode="enroll"
          person={personToEnroll}
          onClose={() => {
            setFaceModalOpen(false);
            setPersonToEnroll(undefined);
            setEnrollPersonId("");
          }}
          onFaceEnrolled={handleFaceEnrollDone}
        />
      )}
    </div>
  );
}
