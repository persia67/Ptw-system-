import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Search, ChevronRight, ChevronLeft, FileText, AlertCircle } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { StatusBadge } from "@/components/ptw/status-badge";
import { usePtwDb } from "@/lib/ptw/use-ptw";
import { PERMIT_TYPES, STATUS_LABEL, permitTypeShort } from "@/lib/ptw/defaults";
import { exportCsv, exportDb } from "@/lib/ptw/storage";
import { toJalaliDateTime, fa } from "@/lib/ptw/date";
import { toast } from "sonner";

export const Route = createFileRoute("/archive")({
  head: () => ({
    meta: [
      { title: "بایگانی مجوزهای کار | سامانه PTW" },
      {
        name: "description",
        content: "جستجو و فیلتر بایگانی مجوزهای کار و برون‌بری خروجی اکسل و پشتیبان.",
      },
      { property: "og:title", content: "بایگانی مجوزهای کار | سامانه PTW" },
      { property: "og:description", content: "آرشیو کامل مجوزهای صادرشده، باطل‌شده و بسته‌شده." },
    ],
  }),
  component: ArchivePage,
});

const PAGE_SIZE = 25;

function ArchivePage() {
  const { db } = usePtwDb();
  const [q, setQ] = useState("");
  const [type, setType] = useState("all");
  const [status, setStatus] = useState("all");
  const [unit, setUnit] = useState("all");
  const [page, setPage] = useState(1);

  const list = useMemo(() => {
    const permits = Array.isArray(db?.permits) ? db.permits : [];
    const query = q.trim().toLowerCase();

    return permits.filter((p) => {
      if (!p) return false;
      if (query) {
        const text =
          `${p.number || ""} ${p.description || ""} ${p.location || ""} ${p.contractor || ""} ${p.supervisorName || ""}`.toLowerCase();
        if (!text.includes(query)) return false;
      }
      if (type !== "all" && p.type !== type) return false;
      if (status !== "all" && p.status !== status) return false;
      if (unit !== "all" && p.unit !== unit) return false;
      return true;
    });
  }, [db?.permits, q, type, status, unit]);

  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedList = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return list.slice(start, start + PAGE_SIZE);
  }, [list, currentPage]);

  const handleExportCsv = () => {
    try {
      if (list.length === 0) {
        toast.info("موردی برای خروجی اکسل وجود ندارد");
        return;
      }
      exportCsv(list);
      toast.success("فایل اکسل (CSV) با موفقیت دانلود شد");
    } catch {
      toast.error("خطا در ایجاد خروجی اکسل");
    }
  };

  const handleExportDb = () => {
    try {
      exportDb(db);
      toast.success("فایل پشتیبان پایگاه‌داده دانلود شد");
    } catch {
      toast.error("خطا در ایجاد فایل پشتیبان");
    }
  };

  const totalPermits = Array.isArray(db?.permits) ? db.permits.length : 0;
  const unitsList = Array.isArray(db?.settings?.units) ? db.settings.units : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <FileText className="size-6 text-primary" />
            بایگانی مجوزها
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {fa(list.length)} مجوز از مجموع {fa(totalPermits)} مورد نمایش داده می‌شود.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={handleExportCsv}>
            <Download className="size-4" />
            خروجی اکسل (CSV)
          </Button>
          <Button variant="outline" onClick={handleExportDb}>
            <Download className="size-4" />
            فایل پشتیبان کامل
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-3 p-4 md:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="جستجو در شماره، شرح کار، محل…"
              className="pr-9"
            />
          </div>
          <Select
            value={type}
            onValueChange={(v) => {
              setType(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="نوع مجوز" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه انواع</SelectItem>
              {PERMIT_TYPES.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.short}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={status}
            onValueChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="وضعیت" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه وضعیت‌ها</SelectItem>
              {Object.entries(STATUS_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={unit}
            onValueChange={(v) => {
              setUnit(v);
              setPage(1);
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="واحد" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه واحدها</SelectItem>
              {unitsList.map((u) => (
                <SelectItem key={u} value={u}>
                  {u}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {list.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
              <AlertCircle className="size-8 text-muted-foreground/50" />
              <span>موردی مطابق فیلترها یافت نشد.</span>
            </CardContent>
          </Card>
        ) : (
          pagedList.map((p) => {
            if (!p?.id) return null;
            return (
              <Link
                key={p.id}
                to="/permits/$permitId"
                params={{ permitId: p.id }}
                className="block rounded-md border border-border bg-card p-3 transition-colors hover:border-primary/50 hover:bg-muted/30"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold">{p.number || "—"}</span>
                    <span className="rounded bg-secondary px-2 py-0.5 text-xs text-secondary-foreground font-medium">
                      {permitTypeShort(p.type, p.customTypeTitle)}
                    </span>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-1 line-clamp-1 text-sm font-medium">
                  {p.description || "بدون شرح"}
                </p>
                <div className="mt-1 text-xs text-muted-foreground flex flex-wrap gap-x-2 gap-y-0.5">
                  <span>{p.unit || "—"}</span>
                  <span>•</span>
                  <span>{p.location || "—"}</span>
                  <span>•</span>
                  <span>
                    {p.contractor
                      ? `پیمانکار: ${p.contractor}`
                      : p.supervisorName
                        ? `سرپرست: ${p.supervisorName}`
                        : ""}
                  </span>
                  <span>•</span>
                  <span dir="ltr">
                    {toJalaliDateTime(p.startAt)} تا {toJalaliDateTime(p.endAt)}
                  </span>
                </div>
              </Link>
            );
          })
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-border pt-4 text-sm text-muted-foreground">
          <div>
            صفحه {fa(currentPage)} از {fa(totalPages)}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={currentPage <= 1}
            >
              <ChevronRight className="size-4 ml-1" />
              قبلی
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage >= totalPages}
            >
              بعدی
              <ChevronLeft className="size-4 mr-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
