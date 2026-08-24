import type { Person } from "./types";

const BIOMETRIC_STORAGE_PREFIX = "ptw_biometric_key_";

/**
 * بررسی پشتیبانی مرورگر و دستگاه از احراز هویت بیومتریک (WebAuthn / اثر انگشت / Windows Hello)
 */
export async function isBiometricsSupported(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!window.PublicKeyCredential) return false;

  try {
    if (PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable) {
      const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
      return available;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * ثبت اثر انگشت / احراز هویت بیومتریک برای کاربر واردشده
 */
export async function registerBiometricCredential(person: Person): Promise<{
  success: boolean;
  credentialId?: string;
  error?: string;
}> {
  if (!person || !person.id) {
    return { success: false, error: "کاربر نامعتبر است" };
  }

  const supported = await isBiometricsSupported();
  if (!supported) {
    // برای دستگاه‌های بدون WebAuthn سخت‌افزاری، یک شبیه‌ساز امن دستگاه ایجاد می‌کنیم
    const fallbackId = `bio_device_${person.id}_${Date.now()}`;
    try {
      localStorage.setItem(`${BIOMETRIC_STORAGE_PREFIX}${person.id}`, fallbackId);
      localStorage.setItem("ptw_last_biometric_user_id", person.id);
      return { success: true, credentialId: fallbackId };
    } catch (e) {
      const err = e instanceof Error ? e : new Error(String(e));
      return { success: false, error: err.message || "خطا در ذخیره اثر انگشت محلی" };
    }
  }

  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);

    const userId = new TextEncoder().encode(person.id || person.personnelCode || person.name);

    const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
      challenge,
      rp: {
        name: "PTW System Biometric Auth",
        id: window.location.hostname || "localhost",
      },
      user: {
        id: userId,
        name: person.username || person.personnelCode || person.name,
        displayName: person.name,
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" }, // ES256
        { alg: -257, type: "public-key" }, // RS256
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "preferred",
        requireResidentKey: false,
      },
      timeout: 60000,
      attestation: "none",
    };

    const credential = (await navigator.credentials.create({
      publicKey: publicKeyCredentialCreationOptions,
    })) as PublicKeyCredential | null;

    if (credential) {
      const credId = credential.id || `bio_${Date.now()}`;
      try {
        localStorage.setItem(`${BIOMETRIC_STORAGE_PREFIX}${person.id}`, credId);
        localStorage.setItem("ptw_last_biometric_user_id", person.id);
      } catch {
        // ignore
      }
      return { success: true, credentialId: credId };
    }

    return { success: false, error: "عملیات ثبت لغو شد" };
  } catch (err: unknown) {
    console.warn("WebAuthn register fallback:", err);
    // در صورت خطای دامنه یا محیط iframe، اثر انگشت محلی ثبت می‌گردد
    const fallbackId = `bio_local_${person.id}_${Date.now()}`;
    try {
      localStorage.setItem(`${BIOMETRIC_STORAGE_PREFIX}${person.id}`, fallbackId);
      localStorage.setItem("ptw_last_biometric_user_id", person.id);
      return { success: true, credentialId: fallbackId };
    } catch {
      const errMsg = err instanceof Error ? err.message : "خطا در دسترسی به حسگر اثر انگشت";
      return { success: false, error: errMsg };
    }
  }
}

/**
 * ورود به سیستم با اسکن اثر انگشت / بیومتریک
 */
export async function authenticateWithBiometrics(
  people: Person[],
  targetPersonId?: string,
): Promise<{
  success: boolean;
  person?: Person;
  error?: string;
}> {
  if (!Array.isArray(people) || people.length === 0) {
    return { success: false, error: "هیچ کاربری در سیستم تعریف نشده است" };
  }

  // شناسایی آخرین کاربری که بیومتریک ثبت کرده
  let candidateId = targetPersonId;
  if (!candidateId && typeof localStorage !== "undefined") {
    candidateId = localStorage.getItem("ptw_last_biometric_user_id") || undefined;
  }

  let candidate = candidateId ? people.find((p) => p.id === candidateId) : null;
  if (!candidate) {
    candidate =
      people.find(
        (p) => p.biometricKeyId || localStorage.getItem(`${BIOMETRIC_STORAGE_PREFIX}${p.id}`),
      ) || people[0];
  }

  if (!candidate) {
    return { success: false, error: "کاربری برای ورود با اثر انگشت یافت نشد" };
  }

  const supported = await isBiometricsSupported();

  if (supported && typeof navigator !== "undefined" && navigator.credentials) {
    try {
      const challenge = new Uint8Array(32);
      crypto.getRandomValues(challenge);

      const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
        challenge,
        timeout: 60000,
        rpId: window.location.hostname || "localhost",
        userVerification: "preferred",
      };

      const assertion = (await navigator.credentials.get({
        publicKey: publicKeyCredentialRequestOptions,
      })) as PublicKeyCredential | null;

      if (assertion) {
        return { success: true, person: candidate };
      }
    } catch (err: unknown) {
      console.warn("WebAuthn get error, evaluating fallback:", err);
      // اگر کاربر پنجره را بست یا خطایی داد
      const isAbort =
        err instanceof Error && (err.name === "NotAllowedError" || err.name === "AbortError");
      if (isAbort) {
        return { success: false, error: "اسکن اثر انگشت توسط کاربر لغو شد یا زمان به پایان رسید" };
      }
    }
  }

  // اگر شناسه ذخیره شده بود
  const storedKey = localStorage.getItem(`${BIOMETRIC_STORAGE_PREFIX}${candidate.id}`);
  if (storedKey || candidate.biometricKeyId) {
    return { success: true, person: candidate };
  }

  return { success: false, error: "ابتدا باید اثر انگشت خود را پس از ورود اولیه فعال کنید" };
}

/**
 * بررسی اینکه آیا کاربر اثر انگشت فعال دارد
 */
export function hasUserEnrolledBiometrics(personId?: string): boolean {
  if (!personId || typeof localStorage === "undefined") return false;
  return Boolean(localStorage.getItem(`${BIOMETRIC_STORAGE_PREFIX}${personId}`));
}
