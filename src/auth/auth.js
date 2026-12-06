
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cookieParser from 'cookie-parser';
import crypto from 'crypto';
import { rateLimit } from 'express-rate-limit';


import dotenv from 'dotenv';
dotenv.config({ override: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SESSION_COOKIE_NAME = 'auth';

let {
    USER_NAME,
    PASS_WORD,
    SESSION_DURATION_DAY,
} = process.env;

SESSION_DURATION_DAY = Number(SESSION_DURATION_DAY);
if (!SESSION_DURATION_DAY || SESSION_DURATION_DAY <= 0) {
    SESSION_DURATION_DAY = 1;
    console.log('env未设置登录过期时间或设置错误参数，使用默认值 1 天');
}

if (!USER_NAME || !PASS_WORD) {
    console.log('env USER_NAME', USER_NAME ? '已设置' : '未设置');
    console.log('env PASS_WORD', PASS_WORD ? '已设置' : '未设置');
    process.exit(1);
};

const COOKIE_SECRET = crypto.createHash('sha256').update(PASS_WORD).digest('hex').substring(0, 32);
const SESSION_DURATION_MS = SESSION_DURATION_DAY * 24 * 3600000;

// console.log(USER_NAME,PASS_WORD,COOKIE_SECRET,SESSION_DURATION_DAY); 

const setSessionCookie = (res) => {
    res.cookie(SESSION_COOKIE_NAME,
        {
            user: USER_NAME,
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
const skipPath = ['/favicon.ico']
const authenticateMiddleware = (req, res, next) => {
    if (skipPath.includes(req.path)) {
        return next();
    };

    // 检查是否存在用户 ID Cookie
    const sessionCookie = req.signedCookies[SESSION_COOKIE_NAME];
    if (sessionCookie && sessionCookie.user) {
        const { user, createdAt } = sessionCookie;
        const age = Date.now() - (createdAt || 0);
        if (user === USER_NAME && age >= 0 && age < SESSION_DURATION_MS) {
            if (age > SESSION_DURATION_MS / 2) { setSessionCookie(res) }
            return next();
        }
    };
    if (req.path.endsWith('.html') || req.path.endsWith('/')) {
        const safePath = getSafeRedirectPath(req.originalUrl);
        const originalPath = encodeURIComponent(safePath);
        return res.redirect(`/login?from=${originalPath}`);
    };
    res.status(401).json({ message: '请登录后重试' });
};

// 登录路由处理函数

// 定义登录限流器
const WINDOW_MINUTES = 2; //分钟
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
function safeCompare(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    const hashA = crypto.createHash('sha256').update(a).digest();
    const hashB = crypto.createHash('sha256').update(b).digest();
    return crypto.timingSafeEqual(hashA, hashB);
};

const loginpage = async (req, res) => {
    const filePath = path.join(__dirname, 'login.html');
    res.sendFile(filePath, (err) => {
        if (err) {
            console.error('发送文件失败:', err);
            res.status(500).send('服务器内部错误');
        }
    });
};

const postlogin = async (req, res) => {
    const { username, password } = req.body || {};

    const ok = safeCompare(username, USER_NAME) && safeCompare(password, PASS_WORD);

    if (ok) {
        setSessionCookie(res);
        return res.status(200).json({ ok, message: '登录成功' });
    } else {
        return res.status(401).json({ message: '用户名或密码不正确' });
    }
};

// 登出路由处理函数
const postlogout = (req, res) => {
    res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax'
    });
    return res.status(200).json({ message: '退出成功' });
};

//初始化
export const initAuth = (app) => {
    app.set('trust proxy', 1);
    app.use(cookieParser(COOKIE_SECRET));

    app.post('/login', loginLimiter, postlogin);
    app.post('/logout', postlogout);
    app.get('/login', loginpage)
    app.use(authenticateMiddleware);

};