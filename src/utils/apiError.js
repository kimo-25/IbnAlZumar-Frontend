// File: src/utils/apiError.js
/**
 * استخراج رسالة الخطأ العربية من رد الـ API بشكل موحّد.
 * الأولوية: message ← detail ← أول خطأ تحقق (errors) ← title ← رسالة الشبكة ← fallback.
 * (ASP.NET ProblemDetails بيرجّع title عام زي "One or more validation errors occurred." فبنفضّل أول خطأ تحقق عليه.)
 */
export function getApiErrorMessage(err, fallback = 'حدث خطأ غير متوقع') {
  const data = err?.response?.data

  if (typeof data === 'string' && data.trim() && !data.trim().startsWith('<')) return data.trim()

  const direct = data?.message || data?.Message || data?.detail || data?.Detail
  if (direct) return String(direct)

  if (data?.errors && typeof data.errors === 'object') {
    const first = Object.values(data.errors).flat().find(Boolean)
    if (first) return String(first)
  }

  const title = data?.title || data?.Title
  if (title) return String(title)

  // مفيش رد من السيرفر أصلاً (شبكة/CORS/timeout)
  if (err && !err.response && err.message) return 'تعذر الاتصال بالخادم. تحقق من الاتصال بالإنترنت وحاول مرة أخرى.'

  return fallback
}