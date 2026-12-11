@echo off
chcp 65001 >nul
title عين ستوديو - السيرفر
cd /d %~dp0
where yt-dlp >nul 2>nul || (echo نصب yt-dlp اول: winget install yt-dlp & pause & exit)
where node >nul 2>nul || (echo نصب Node.js اول من nodejs.org & pause & exit)
start "" /b node server.js
where cloudflared >nul 2>nul && (echo. & echo انسخ الرابط اللي ينتهي بـ trycloudflare.com وحطه بالموقع & cloudflared tunnel --url http://localhost:8790) || (echo cloudflared مو منصب، نصبه: winget install Cloudflare.cloudflared & pause)
