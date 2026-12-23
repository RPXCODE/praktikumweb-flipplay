<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Seed akun awal:
     * - Akun creator dibuat khusus melalui seeder (tidak bisa melalui register).
     * - Akun user standar dengan role default 'user'.
     */
    public function run(): void
    {
        $creator = User::firstOrNew(['email' => 'creator@flipplay.test']);
        $creator->forceFill([
            'name' => 'FlipPlay Creator',
            'password' => Hash::make('password123'),
            'role' => User::ROLE_CREATOR,
        ])->save();

        $user1 = User::firstOrNew(['email' => 'himam@example.com']);
        $user1->forceFill([
            'name' => 'IQODHUL HIMAM',
            'password' => Hash::make('password123'),
            'role' => User::ROLE_USER,
        ])->save();

        $user2 = User::firstOrNew(['email' => 'demo@example.com']);
        $user2->forceFill([
            'name' => 'Demo User',
            'password' => Hash::make('password123'),
            'role' => User::ROLE_USER,
        ])->save();
    }
}
