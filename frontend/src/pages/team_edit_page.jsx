import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI } from '../services/api';
import Swal from 'sweetalert2';

const EditTeamPage = () => {
  const { id } = useParams(); //mengambil parameter id dari url
  const navigate = useNavigate(); //redirect ke halaman lain
  const [formData, setFormData] = useState({ //menampung data form 
    name_team: '', //default kosong
  });
  const [loading, setLoading] = useState(false); //status loading saat submit form
  const [fetchLoading, setFetchLoading] = useState(true); //status loading saat fetch data dri api
  const [error, setError] = useState(null); //menyimpan pesan eror jika ada

  useEffect(() => { 
    fetchTeamDetail(); //jalankan fetch saat komponen pertama kali di render
  }, [id]); //jika id berubah maka panggil ulang fetch

  const fetchTeamDetail = async () => { //mengambil data tim 
    try {
      setFetchLoading(true); 
      const response = await teamAPI.getById(id); //memanggil api dari detail tim
      setFormData({
        name_team: response.data.name_team, //isi form dengan data dari backend
      });
    } catch (err) {
      setError('Gagal mengambil data tim');
      console.error('Error fetching team:', err); //menampilkan detail eror di console
    } finally {
      setFetchLoading(false); //stop loading
    }
  };

  const handleChange = (e) => { //update form setiap kali input berubah
    setFormData({
      ...formData, //copy data lama
      [e.target.name]: e.target.value //update fields sesuai input 
    });
  };

  const handleSubmit = async (e) => { //submit form edit tim
    e.preventDefault(); //cegah reload page
    setLoading(true); //mulai loading
    setError(null); //reset eror

    try {
      await teamAPI.update(id, formData); //memanggil api untuk update tim
      Swal.fire({
        icon: 'success',
        title: 'Berhasil!',
        text: 'Data tim berhasil diperbarui ',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn', // pakai style dari index.css
        },
      }).then(() => {
        navigate('/teams');
      }); //jika berhasil maka di redirect ke halaman teams
    } catch (err) {
      const errorMsg = err.response?.data?.detail || 'Gagal mengupdate tim.';
      Swal.fire({
        icon: 'error',
        title: 'Gagal!',
        text: errorMsg,
        confirmButtonText: 'Coba Lagi',
        customClass: {
          confirmButton: 'swal-error-btn', // tombol merah dari index.css
        },
      });
    } finally {
      setLoading(false); //selesai submit stop loading
    }
  };

  if (fetchLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data tim...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-gray-900">Edit Tim</h1>
          <p className="mt-1 text-sm text-gray-600">
            Perbarui informasi tim Anda
          </p>
        </div>

        {/* Form Card */}
        <div className="bg-white shadow-sm rounded-lg">
          <form onSubmit={handleSubmit} className="p-6 space-y-6">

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
                    Menyimpan...
                  </span>
                ) : (
                  'Simpan Perubahan'
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  );
};

export default EditTeamPage;