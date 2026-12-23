<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleMiddleware
{
    /**
     * Memastikan pengguna yang terautentikasi memiliki salah satu role yang diizinkan.
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = auth('api')->user();

        if (!$user) {
            return response()->json([
                'status' => 'error',
                'message' => 'Unauthenticated. Token diperlukan untuk mengakses resource ini.',
            ], 401);
        }

        if (!$user->hasRole(...$roles)) {
            return response()->json([
                'status' => 'error',
                'message' => 'Forbidden. Akses ditolak, hanya role (' . implode(', ', $roles) . ') yang diizinkan mengakses endpoint ini.',
                'your_role' => $user->role,
            ], 403);
        }

        return $next($request);
    }
}
