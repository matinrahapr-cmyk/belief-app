export const fa = (n: number | string) => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[+d])
export const toman = (rial: number) => fa((rial / 10).toLocaleString('en-US')) + ' تومان'
export const DAY = 86400
export const nowS = () => Math.floor(Date.now() / 1000)
export const faDate = (ts: number) => new Date(ts * 1000).toLocaleDateString('fa-IR')
