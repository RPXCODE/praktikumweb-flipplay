<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class AuthController extends Controller
{
    /**
     * Registrasi pengguna baru.
     * Role selalu ditetapkan secara paksa ke 'user' dan tidak boleh dikirim/ditentukan dari request.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = new User();
        $user->name = $validated['name'];
        $user->email = $validated['email'];
        $user->password = $validated['password'];
        $user->role = User::ROLE_USER;
        $user->save();

        return response()->json([
            'status' => 'success',
            'message' => 'Registrasi berhasil. Akun dibuat dengan role default user.',
            'data' => new UserResource($user),
        ], 201);
    }

    /**
     * Login pengguna dan mengembalikan JWT token.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->validated();

        $token = auth('api')->attempt($credentials);

        if (!$token) {
            return response()->json([
                'status' => 'error',
                'message' => 'Login gagal. Email atau password salah.',
            ], 401);
        }

        /** @var User $user */
        $user = auth('api')->user();

        return response()->json([
            'status' => 'success',
            'message' => 'Login berhasil.',
            'access_token' => $token,
            'token_type' => 'bearer',
            'expires_in' => auth('api')->factory()->getTTL() * 60,
            'user' => new UserResource($user),
        ], 200);
    }

    /**
     * Menampilkan profil pengguna yang sedang terautentikasi via JWT.
     */
    public function me(): JsonResponse
    {
        /** @var User $user */
        $user = auth('api')->user();
        $user->loadCount('media');

        return response()->json([
            'status' => 'success',
            'message' => 'Profil pengguna berhasil dimuat.',
            'data' => new UserResource($user),
        ], 200);
    }

    /**
     * Logout dan menginvalidasi (blacklist) token JWT sehingga tidak dapat dipakai lagi.
     */
    public function logout(): JsonResponse
    {
        auth('api')->logout(true);

        return response()->json([
            'status' => 'success',
            'message' => 'Logout berhasil. Token telah diinvalidasi dan tidak dapat digunakan lagi.',
        ], 200);
    }
}
