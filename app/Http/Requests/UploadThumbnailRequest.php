<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UploadThumbnailRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Validasi tipe dan ukuran file gambar thumbnail (maks 2 MB).
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'thumbnail' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ];
    }

    /**
     * Pesan validasi kustom.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'thumbnail.required' => 'File thumbnail wajib diunggah.',
            'thumbnail.file' => 'Input thumbnail harus berupa file yang valid.',
            'thumbnail.image' => 'File thumbnail harus berupa gambar.',
            'thumbnail.mimes' => 'Format file thumbnail harus berupa jpg, jpeg, png, atau webp.',
            'thumbnail.max' => 'Ukuran file thumbnail maksimal 2 MB (2048 KB).',
        ];
    }
}
