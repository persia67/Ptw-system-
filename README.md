# سامانه مدیریت مجوز کار (PTW) و قفل‌گذاری برچسب‌گذاری (LOTO)

<div dir="rtl">

## 📋 درباره پروژه

این سامانه برای مدیریت مجوزهای کار (Permit To Work - PTW) و سیستم قفل‌گذاری و برچسب‌گذاری (Lockout/Tagout - LOTO) در واحدهای صنعتی طراحی شده است. هدف اصلی این سیستم، پیاده‌سازی یک فرآیند چندمرحله‌ای برای صدور، بررسی، تأیید و بایگانی مجوزهای کاری با رعایت کامل استانداردهای ایمنی و بهداشت حرفه‌ای است.

### ✨ ویژگی‌های اصلی

- **صدور مجوز کار (PTW)**: فرآیند کامل صدور مجوز از درخواست اولیه تا تأیید نهایی
- **سیستم تأیید چندمرحله‌ای**: نیاز به امضا و تأیید چندین مسئول و مدیر
- **مدیریت LOTO**: صدور و ابطال مجوزهای قفل‌گذاری و برچسب‌گذاری
- **تمدید مجوز**: امکان تمدید مجوزهای صادر شده
- **ابطال مجوز**: امکان ابطال مجوز در شرایط خاص
- **شرایط ویژه**: پشتیبانی از شرایط کاری خاص و الزامات ایمنی اضافی
- **بایگانی محلی**: ذخیره‌سازی مجوزهای نهایی‌شده در حافظه محلی
- **چاپ مجوز**: امکان پرینت مجوزها در صورت نیاز
- **پیگیری وضعیت**: مشاهده وضعیت هر مجوز در هر لحظه

### 🏭 موارد کاربرد

- کارخانجات تولید ورق گالوانیزه و رنگی
- صنایع نفت، گاز و پتروشیمی
- کارخانجات سیمان و فولاد
- هر محیط صنعتی که نیاز به سیستم مجوز کار دارد

## 🚀 نصب و راه‌اندازی

### پیش‌نیازها

- Node.js (نسخه 18 یا بالاتر)
- npm یا bun
- Git

### نصب

```bash
# کلون کردن مخزن
git clone <this-repository-url>
cd <repository-name>

# نصب وابستگی‌ها
npm install

# اجرای سرور توسعه
npm run dev
```

### ساخت نسخه production

```bash
# ساخت نسخه وب
npm run build

# ساخت نسخه دسکتاپ (Windows)
npm run dist:win
```

## 📦 اسکریپت‌های موجود

| دستور | توضیح |
|-------|-------|
| `npm run dev` | اجرای سرور توسعه |
| `npm run build` | ساخت نسخه production |
| `npm run preview` | پیش‌نمایش نسخه ساخته‌شده |
| `npm run tauri:build` | ساخت نسخه دسکتاپ با Tauri |
| `npm run electron:dev` | اجرای نسخه Electron در حالت توسعه |
| `npm run dist:win` | ساخت نسخه نصبی Windows |
| `npm run cap:sync` | همگام‌سازی با Capacitor برای موبایل |
| `npm run lint` | بررسی کد با ESLint |
| `npm run format` | فرمت‌بندی کد با Prettier |

## 🏗️ معماری پروژه

```
├── src/                    # کد منبع اصلی
│   ├── components/         # کامپوننت‌های React
│   ├── routes/             # مسیرهای برنامه
│   ├── lib/                # کتابخانه‌های کمکی
│   └── hooks/              # هوک‌های سفارشی
├── database/               # پایگاه داده
│   └── migrations/         # مهاجرت‌های پایگاه داده
├── electron/               # کد Electron برای دسکتاپ
├── src-tauri/              # کد Tauri برای دسکتاپ
├── public/                 # فایل‌های استاتیک
└── scripts/                # اسکریپت‌های کمکی
```

## 🔐 انواع مجوزها

- **مجوز کار گرم**: برای عملیات جوشکاری، برشکاری و سایر کارهای دارای شعله باز
- **مجوز کار سرد**: برای کارهای عمومی بدون خطر آتش‌سوزی
- **مجوز ورود به فضای بسته**: برای ورود به مخازن، چاه‌ها و فضاهای محدود
- **مجوز کار در ارتفاع**: برای کارهای بالای 2 متر از سطح زمین
- **مجوز حفاری**: برای عملیات خاکبرداری و حفاری
- **مجوز انرژی**: برای کار بر روی تجهیزات تحت فشار یا برق‌دار

## 📱 پلتفرم‌های پشتیبانی‌شده

- **وب اپلیکیشن**: قابل اجرا در مرورگر
- **دسکتاپ Windows**: نسخه نصبی مستقل
- **موبایل Android**: از طریق Capacitor

## 🛠️ تکنولوژی‌های استفاده‌شده

- **Frontend**: React 19, TypeScript, Vite
- **UI Components**: Radix UI, Tailwind CSS
- **State Management**: TanStack Query, TanStack Router
- **Desktop**: Tauri, Electron
- **Mobile**: Capacitor
- **Database**: SQLite (ذخیره‌سازی محلی)

## 📝 مستندات

برای اطلاعات بیشتر در مورد نحوه استفاده از سیستم، لطفاً به مستندات داخلی مراجعه کنید.

## 🤝 مشارکت

برای مشارکت در توسعه این پروژه، لطفاً ابتدا با تیم هماهنگ کنید.

## 📄 مجوز

این پروژه اختصاصی است و تمام حقوق محفوظ می‌باشد.

---

<div align="center">

**ساخته‌شده با ❤️ برای ارتقای ایمنی در محیط‌های صنعتی**

</div>

</div>

---

## Build with Lovable

This project was built with [Lovable](https://lovable.dev). Continue developing in the [Lovable editor](https://lovable.dev/projects/2c2f551b-ca1a-4529-a5c5-30d2ec0a1cf8).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable.

**Live app**: https://ptw-system.lovable.app
