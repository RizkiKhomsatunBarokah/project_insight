import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { authAPI } from '../services/api';
import Swal from 'sweetalert2';
import 'sweetalert2/dist/sweetalert2.min.css';

const EditProfile = () => {
  const navigate = useNavigate(); //redirect ke halaman lain
  const [loading, setLoading] = useState(false); //status loading saat request sedang berjalan
  const [message, setMessage] = useState({ type: '', text: '' }); //menampilkan pesan
  const [previewImage, setPreviewImage] = useState(null); //menyimpan gambar preview(sebelum dikirim)
  
  const [formData, setFormData] = useState({ //state untuk form input profile
    username: '',
    email: '',
    profile_image: null
  });

  const [originalData, setOriginalData] = useState({}); //simpan data asli sebelum di edit

  useEffect(() => { //ambil data profile saat komponen pertama kali di render
    fetchProfile();
  }, []);

  const fetchProfile = async () => { //mengambil data profile user dari api
    try {
      const response = await authAPI.getProfile(); //request data profile ke backend
      const userData = {
        username: response.data.username,
        email: response.data.email,
        profile_image: response.data.profile_image
      };
      setFormData(userData); //isi form dengan data dari backend
      setOriginalData(userData); //simpan juga data aslinya
      
      if (response.data.profile_image) { //jika ada foto profile, tampilkan di preview
        setPreviewImage(response.data.profile_image);
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
      setMessage({ type: 'error', text: 'Gagal memuat data profil' });
    }
  };

  //menangani perubahan input teks
  const handleChange = (e) => {
    const { name, value } = e.target; //mengambil nama dan nilai field input
    setFormData({
      ...formData,
      [name]: value //update field yang berubah
    });
  };

  //menangani perubahan input file (foto profile)
  const handleImageChange = (e) => {
    const file = e.target.files[0]; //ambil file pertama yang di pilih
    if (file) {
      // Validasi jenis file harus image
      if (!file.type.startsWith('image/')) {
        setMessage({ type: 'error', text: 'File harus berupa gambar' });
        return;
      }

      // Validasi ukuran maksimal 5 mb
      if (file.size > 5 * 1024 * 1024) {
        setMessage({ type: 'error', text: 'Ukuran file maksimal 5MB' });
        return;
      }

      //simpan file ke formData
      setFormData({
        ...formData,
        profile_image: file
      });

      // buat preview gambar dari file
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewImage(reader.result); //hasil file dibaca sebagai base64 untuk preview
      };
      reader.readAsDataURL(file); //baca file sebagai dataURL
    }
  };

  //menghapus foto profile
  const handleRemoveImage = () => {
    setFormData({
      ...formData,
      profile_image: ""
    });
    setPreviewImage(null);
  };

  //submit form edit profile
  const handleSubmit = async (e) => {
    e.preventDefault(); //cegah reload page
    setLoading(true); //tampilkan loading true saat request mulai
    setMessage({ type: '', text: '' }); //reset pesan

    try {
      // gunakan formData untuk bisa upload file
      const submitData = new FormData();
      submitData.append('username', formData.username);
      submitData.append('email', formData.email);
      
      // hanya upload image jika user memilih image baru
      if (formData.profile_image && typeof formData.profile_image !== 'string') {
        submitData.append('profile_image', formData.profile_image);
      }else if (formData.profile_image === ""){
        submitData.append("profile_image", "");
      }

      const response = await authAPI.updateProfile(submitData); //kirim request ke backend

      Swal.fire({
        icon: 'success',
        title: 'Berhasil!',
        text: 'Profil berhasil diperbarui!',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      }).then(() => {
        localStorage.setItem('username', formData.username);
        navigate('/profile');
      });


    } catch (error) {
      if (error.response?.data) {
        const errors = error.response.data;
        let errorMessage = 'Gagal memperbarui profil. ';
        
        //tampilkan eror spesifik dari backend
        if (errors.username) {
          errorMessage += Array.isArray(errors.username) ? errors.username[0] : errors.username;
        } else if (errors.email) {
          errorMessage += Array.isArray(errors.email) ? errors.email[0] : errors.email;
        } else if (errors.detail) {
          errorMessage += errors.detail;
        }
        
        setMessage({ type: 'error', text: errorMessage });
        Swal.fire({
          icon: 'error',
          title: 'Gagal!',
          text: errorMessage,
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });

      } else {
        setMessage({ type: 'error', text: 'Terjadi kesalahan. Silakan coba lagi.' });
        Swal.fire({
          icon: 'error',
          title: 'Gagal!',
          text: 'Terjadi kesalahan. Silakan coba lagi.',
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });
      }
    } finally {
      setLoading(false); //hasilnya matikan loading
    }
  };

  //untuk membatalkan edit (balik ke halaman profile)
  const handleCancel = () => {
    navigate('/profile');
  };

  return (
    <DashboardLayout>
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center mb-2">
            <button
              onClick={handleCancel}
              className="mr-4 p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Edit Profil</h1>
              <p className="text-gray-600">Perbarui informasi profil Anda</p>
            </div>
          </div>
        </div>

        {/* Form */}
        <div className="bg-white shadow-sm rounded-lg p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Profile Image Section */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Foto Profil
              </label>
              <div className="flex items-center space-x-6">
                {/* Image Preview */}
                <div className="relative">
                  {previewImage ? (
                    <img
                      src={previewImage}
                      alt="Profile Preview"
                      className="w-24 h-24 rounded-full object-cover border-4 border-gray-200"
                    />
                  ) : (
                    <div className="w-24 h-24 rounded-full bg-indigo-600 flex items-center justify-center text-white text-3xl font-bold border-4 border-gray-200">
                      {formData.username.charAt(0).toUpperCase()}
                    </div>
                  )}
                  
                  {previewImage && (
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  )}
                </div>

                {/* Upload Button */}
                <div className="flex-1">
                  <label className="cursor-pointer inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 transition-colors">
                    <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Upload Foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      className="hidden"
                    />
                  </label>
                  <p className="mt-2 text-xs text-gray-500">
                    JPG, PNG atau GIF. Maksimal 5MB.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-6">
              {/* Username Field */}
              <div className="mb-5">
                <label htmlFor="username" className="block text-sm font-medium text-gray-700 mb-2">
                  Username
                </label>
                <input
                  type="text"
                  id="username"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="Masukkan username"
                />
              </div>

              {/* Email Field */}
              <div className="mb-5">
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  id="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  placeholder="contoh@email.com"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3 pt-4 border-t border-gray-200">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium"
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Menyimpan...
                  </span>
                ) : (
                  'Simpan Perubahan'
                )}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={loading}
                className="flex-1 px-4 py-3 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors disabled:opacity-50 font-medium"
              >
                Batal
              </button>
            </div>
          </form>
        </div>

        {/* Info Box */}
        <div className="mt-6 bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex">
            <svg className="w-5 h-5 text-blue-600 mr-3 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <div className="text-sm text-blue-800">
              <p className="font-medium mb-1">Tips Profil:</p>
              <ul className="list-disc ml-4 space-y-1">
                <li>Gunakan foto profil yang jelas dan profesional</li>
                <li>Username akan ditampilkan di berbagai tempat dalam aplikasi</li>
                <li>Email digunakan untuk notifikasi dan reset password</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default EditProfile;