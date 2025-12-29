import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
    // Browser automatically handles cookies with credentials
    const cloned = req.clone({
        withCredentials: true
    });
    return next(cloned);
};
