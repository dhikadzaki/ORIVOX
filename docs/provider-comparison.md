# Perbandingan Provider AI — ORIVOX

## Rangking Provider

```
Provider       Biaya       Performa   Setup   Cocok Untuk
──────────────────────────────────────────────────────────────────
Groq          ⭐⭐⭐⭐⭐     ⭐⭐⭐⭐    ⭐⭐⭐⭐   Production murah + cepat
              (Gratis)     (Cepat)    (Mudah)

Ollama        ⭐⭐⭐⭐⭐     ⭐⭐⭐      ⭐⭐⭐     Local, privasi, offline
              (Gratis)     (Tergantung (Sedang)
                           hardware)

OpenAI        ⭐⭐⭐        ⭐⭐⭐⭐⭐   ⭐⭐⭐⭐⭐  Model terbaik
              (Bayar)      (Terbaik)  (Mudah)

Noop          ⭐⭐⭐⭐⭐     ⭐⭐⭐      ⭐⭐⭐⭐⭐  Testing, tanpa AI
              (Gratis)     (Sangat    (Otomatis)
                           terbatas)
```

## Detail Lengkap

| Rank | Provider | Biaya | Kecepatan | Kualitas Model | Setup | API Key |
|---|---|---|---|---|---|---|
| 🥇 | **Groq** | **Gratis** 🆓 | ⚡ Sangat cepat | 👍 Baik (Llama 3, Mixtral) | Daftar web, dapat key | `GROQ_API_KEY` |
| 🥈 | **Ollama** | **Gratis** 🆓 | 🐢 Tergantung GPU | 👍 Banyak pilihan | Install + download model | Tidak perlu |
| 🥉 | **OpenAI** | 💰 Berbayar | ⚡ Cepat | 🏆 Terbaik | Daftar + isi saldo | `OPENAI_API_KEY` |
| 4 | **Noop** | **Gratis** 🆓 | 🚀 Instan | ❌ Sangat terbatas | Tidak perlu | Tidak perlu |

## Rekomendasi

```text
┌─────────────────────────────────────────────────────────┐
│   🏆 REKOMENDASI UTAMA: GROQ                            │
│                                                          │
│   Kelebihan:                                             │
│   ✅ Gratis — tanpa biaya                                │
│   ✅ Cepat — LPU inference (bukan GPU biasa)             │
│   ✅ OpenAI-compatible — gampang integrasi               │
│   ✅ Model kencang — Llama 3, Mixtral, Gemma             │
│                                                          │
│   Cara mulai:                                            │
│   1. Buka console.groq.com                               │
│   2. Daftar (gratis)                                     │
│   3. Copy API Key                                        │
│   4. Set export GROQ_API_KEY=key_anda                    │
│   5. Set export ORIVOX_AI_PROVIDER=groq                  │
│   6. Jalankan orivox                                     │
└─────────────────────────────────────────────────────────┘
```

## Perbandingan Kecepatan (Estimasi)

```
Groq     ████████████████████████████████  100%  (hingga 1.400 token/detik)
OpenAI   █████████████████████████          75%  (hingga 1.000 token/detik)
Ollama   ███████████                       30%  (tergantung GPU lokal)
Noop     ████████████████████████████████  100%  (instan, tanpa jaringan)
```

## Biaya Bulanan (Estimasi)

| Pemakaian | Groq | Ollama | OpenAI |
|---|---|---|---|
| Ringan (100 req/hari) | **$0** | **$0** | ~$3–5 |
| Sedang (1.000 req/hari) | **$0** | **$0** | ~$30–50 |
| Berat (10.000 req/hari) | **$0** | **$0** | ~$300–500 |
| Local testing | **$0** | **$0** | **$0** |
