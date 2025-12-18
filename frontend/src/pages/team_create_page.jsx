import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout'; //layout dashboard untuk wrapper ui
import { teamAPI } from '../services/api';
import Swal from 'sweetalert2';

const CreateTeamPage = () => {
  const navigate = useNavigate(); //redirect ke halaman lain
  const [formData, setFormData] = useState({ //state untuk data form
    name_team: '', //default nama tim kosong
  });
  const [loading, setLoading] = useState(false); //status loading saat submit
  const [error, setError] = useState(null); //state untuk menyimpan pesan eror

  const handleChange = (e) => { //untuk handle perubahan input form
    setFormData({
      ...formData, //copy isi formdata lama
      [e.target.name]: e.target.value //update field sesuai dengan input
    });
  };

  const handleSubmit = async (e) => { //untuk handle submit
    e.preventDefault(); //cegah reload page
    setLoading(true); //set loading saat proses dimulai
    setError(null); //reset eror biar kosong

    try {
      const response = await teamAPI.create(formData); //memnggil api untuk buat tim baru
      const newTeam = response.data;
      const newTeamId = newTeam.id;

      await Swal.fire({
        title: 'Berhasil!',
        text: 'Tim baru berhasil dibuat 🎉',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn', // sesuai style kamu di index.css
        },
      });
      navigate(`/teams/${newTeamId}`); //jika berhasil maka redirect ke halaman teams
    } catch (err) {
      Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Terjadi kesalahan saat membuat tim',
        icon: 'error',
        confirmButtonText: 'Coba Lagi',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error creating team:', err);
    } finally {
      setLoading(false); //apapun hasilnya, loading di set false
    }
  };

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Buat Tim Baru</h1>
          <p className="mt-1 text-sm text-gray-600">
            Buat tim baru untuk berkolaborasi dengan anggota lainnya
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white shadow-sm rounded-lg">
          <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Error Alert */}
            {error && (
              <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded">
                <div className="flex">
                  <svg className="h-5 w-5 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <p className="ml-3 text-sm text-red-700">{error}</p>
                </div>
              </div>
            )}

            {/* Nama Tim */}
            <div>
              <label htmlFor="name_team" className="block text-sm font-medium text-gray-700 mb-2">
                Nama Tim <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="name_team"
                name="name_team"
                value={formData.name_team}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Masukkan nama tim"
              />
              <p className="mt-1 text-sm text-gray-500">
                Berikan nama yang jelas untuk tim Anda
              </p>
            </div>

            {/* Info Box */}
            <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded">
              <div className="flex">
                <svg className="h-5 w-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <div className="ml-3">
                  <p className="text-sm text-blue-700">
                    Setelah tim dibuat, Anda akan menjadi owner tim dan dapat menambahkan anggota tim.
                  </p>
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end space-x-3 pt-6 border-t border-gray-200">
              <button
                type="button"
                onClick={() => navigate('/teams')}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <span className="flex items-center">
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Membuat...
                  </span>
                ) : (
                  'Buat Tim'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default CreateTeamPage;