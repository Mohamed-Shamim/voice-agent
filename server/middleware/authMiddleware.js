import jwt from 'jsonwebtoken';

export const verifyToken = (req, res, next) => {
  const token = req.cookies.accessToken || req.cookies['authjs.session-token'] || req.cookies['__Secure-authjs.session-token'];
  
  if (!token) {
    return res.status(401).json({ success: false, message: "Unauthorized - no token" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded) {
      return res.status(401).json({ success: false, message: "Unauthorized - invalid token" });
    }

    req.userId = decoded.userId || decoded.id;
    next();
  } catch (error) {
    console.warn(`[Auth] Token verification failed: ${error.message}`);
    return res.status(401).json({ success: false, message: "Unauthorized" });
  }
};
