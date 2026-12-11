import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import { rateLimit } from 'express-rate-limit';

import dotenv from 'dotenv';
dotenv.config({ override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SESSION_COOKIE_NAME = 'auth';

const authFilePath = path.join(process.cwd(), 'auth');
let authConfig = {};
try {
    const dirPath = path.dirname(authFilePath);
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
    if (!fs.existsSync(authFilePath)) {
        const d = { COOKIE_SECRET: crypto.randomBytes(16).toString('hex') };
        fs.writeFileSync(authFilePath, JSON.stringify(d, null, 2), 'utf-8');
    }
    const data = fs.readFileSync(authFilePath, 'utf-8');
    authConfig = JSON.parse(data);
} catch (error) {
    console.error('操作文件时出错:', error);
}

if (!authConfig.COOKIE_SECRET) {
    authConfig.COOKIE_SECRET = crypto.randomBytes(16).toString('hex');
}

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const derivedKey = crypto.scryptSync(password, salt, 64).toString('hex');
    return `${salt}:${derivedKey}`;
}

function verifyPassword(password, storedHash) {
    if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
    const [salt, key] = storedHash.split(':');
    if (!salt || !key) return false;
    const keyBuffer = Buffer.from(key, 'hex');
    const derivedKey = crypto.scryptSync(password, salt, 64);
    if (keyBuffer.length !== derivedKey.length) return false;
    return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

function saveUser(data) {
    const isValidString = (str) => typeof str === 'string' && str.trim().length > 0;
    if (!isValidString(data?.username) || !isValidString(data?.password)) {
        return { ok: false, msg: '无效的用户名或密码' };
    }
    try {
        const d = {
            id: crypto.randomBytes(16).toString('hex'),
            USERNAME: data.username,
            PASSWORD: hashPassword(data.password),
            COOKIE_SECRET: authConfig.COOKIE_SECRET,
        };
        fs.writeFileSync(authFilePath, JSON.stringify(d, null, 2), 'utf-8');
        authConfig = d;
        return { ok: true, msg: '保存成功' };
    } catch (error) {
        console.error('保存user失败:', error);
        return { ok: false, msg: '保存失败' };
    }
}

let { SESSION_DURATION_DAY } = process.env;
SESSION_DURATION_DAY = Number(SESSION_DURATION_DAY);

if (!SESSION_DURATION_DAY || SESSION_DURATION_DAY <= 0) {
    SESSION_DURATION_DAY = 1;
    console.log('env未设置登录过期时间或设置错误参数，使用默认值 1 天');
}

const SESSION_DURATION_MS = SESSION_DURATION_DAY * 24 * 3600000;
const setSessionCookie = (res) => {
    res.cookie(
        SESSION_COOKIE_NAME,
        {
            id: authConfig.id,
            createdAt: Date.now()
        },
        {
            maxAge: SESSION_DURATION_MS,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            signed: true,
            sameSite: 'lax'
        }
    );
};

// --- 认证中间件和路由处理函数 ---
function getSafeRedirectPath(url) {
    if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\')) {
        return url;
    }
    return '/';
}

const skipPath = ['/favicon.ico'];
const authenticateMiddleware = (req, res, next) => {
    if (skipPath.includes(req.path)) {
        return next();
    }

    const sessionCookie = req.signedCookies[SESSION_COOKIE_NAME];
    if (sessionCookie && sessionCookie.id) {
        const { id, createdAt } = sessionCookie;
        const age = Date.now() - (createdAt || 0);
        if (id === authConfig.id && age >= 0 && age < SESSION_DURATION_MS) {
            if (age > SESSION_DURATION_MS / 2) { setSessionCookie(res); }
            return next();
        }
    }
    if (req.path.endsWith('.html') || req.path.endsWith('/')) {
        const safePath = getSafeRedirectPath(req.originalUrl);
        const originalPath = encodeURIComponent(safePath);
        return res.redirect(`/login?from=${originalPath}`);
    }
    res.status(401).json({ message: '请登录后重试' });
};

// 定义登录限流器
const WINDOW_MINUTES = 2; // 分钟
const loginLimiter = rateLimit({
    windowMs: WINDOW_MINUTES * 60 * 1000,
    limit: 6,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
        message: '登录失败过多，请稍后再试'
    }
});

const loginpage = async (req, res) => {
    const filePath_1 = path.join(__dirname, 'login.html');
    const filePath_2 = path.join(__dirname, 'init.html');
    const filePath = (authConfig.USERNAME && authConfig.PASSWORD) ? filePath_1 : filePath_2;
    res.sendFile(filePath, (err) => {
        if (err) {
            console.error('发送文件失败:', err);
            res.status(500).send('服务器内部错误');
        }
    });
};
const passwordpage = async (req, res) => {
    const filePath = path.join(__dirname, 'password.html');;
    res.sendFile(filePath, (err) => {
        if (err) {
            console.error('发送文件失败:', err);
            res.status(500).send('服务器内部错误');
        }
    });
};

const postlogin = async (req, res) => {
    const { username, password } = req.body || {};
    let ok = false;
    let message = '登录成功';
    if (authConfig.USERNAME && authConfig.PASSWORD) {
        ok = username === authConfig.USERNAME && verifyPassword(password, authConfig.PASSWORD);
        if (!ok) message = '用户名或密码错误';
    } else {
        const r = saveUser({ username, password });
        ok = r.ok;
        message = r.msg;
    }

    if (ok) {
        setSessionCookie(res);
        return res.status(200).json({ ok, message });
    } else {
        return res.status(400).json({ message });
    }
};
const postpassword = async (req, res) => {
    const { oldpassword, newpassword } = req.body || {};
    console.log(oldpassword, newpassword)
    if (!verifyPassword(oldpassword, authConfig.PASSWORD)) {
        return res.status(400).json({ message: '旧密码错误' });
    };

    const r = saveUser({ username: authConfig.USERNAME, password: newpassword });
    const ok = r.ok;
    const message = r.msg;

    if (ok) {
        // setSessionCookie(res);
        return res.status(200).json({ ok, message });
    } else {
        return res.status(400).json({ message });
    }
}
// 登出路由处理函数
const postlogout = (req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        signed: true,
        sameSite: 'lax'
    });
    return res.status(200).json({ message: '退出成功' });
};

// 初始化
export const initAuth = (app) => {
    app.set('trust proxy', 1);
    app.use(cookieParser(authConfig.COOKIE_SECRET));

    app.post('/login', loginLimiter, postlogin);
    app.post('/logout', postlogout);
    app.get('/login', loginpage);
    app.use(authenticateMiddleware);
    app.get('/password', passwordpage);
    app.post('/password', postpassword);
};
