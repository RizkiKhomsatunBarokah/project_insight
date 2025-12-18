import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { surveyAPI } from '../services/api';
import Swal from 'sweetalert2';

const EditSurveyPage = () => {
  const { id } = useParams(); //ambil parameter id survey dari url
  const navigate = useNavigate(); //redirect ke halaman lain
  const [loading, setLoading] = useState(false); //state untuk status loading
  const [fetchLoading, setFetchLoading] = useState(true); //state untuk loading saat fetch data awal
  const [error, setError] = useState(null);//menyimpan pesan eror
  
  const selectedTeamRole = localStorage.getItem('selected_team_role'); //ambil role team dari localstorage

  const [formData, setFormData] = useState({ //state menyimpan data form edit survey
    title: '',
    description: '',
    status: 'draft',
    distribution_type: 'private',
    start_date: '',
    end_date: '',
  });

  useEffect(() => { //jalan pertama kali saat komponen mount
    if (selectedTeamRole !== 'manager'){ //jika user bukan manager
        navigate('/surveys/list'); //redirect ke halaman surveys/list
    } else { //jika user manager 
        fetchSurveyDetail(); //ambil detail survey
    }
  }, [selectedTeamRole, navigate]);//fetch tergantung pada role dan navigate

  const fetchSurveyDetail = async () => { //fungsi async untuk ambil detail survey dari api
    try {
      setFetchLoading(true); //aktifkan status loading
      const response = await surveyAPI.getById(id); //memanggil api
      const survey = response.data; //simpan hasil response survey
      
      // Format datetime untuk input datetime-local
      const formatDateTime = (dateStr) => { //fungsi bantu untuk ubah format tanggal ke format input
        if (!dateStr) return '';//kalau kosong nanti return string kosong
        const date = new Date(dateStr); //ubah string ke objek date
        const year = date.getFullYear(); //ambil tahun
        const month = String(date.getMonth() + 1).padStart(2, '0'); //ambil bulan, tambahkan nol depan jika bulan 1 digit
        const day = String(date.getDate()).padStart(2, '0'); //ambil tanggal
        const hours = String(date.getHours()).padStart(2, '0');//ambil jam
        const minutes = String(date.getMinutes()).padStart(2, '0');//ambil menit
        return `${year}-${month}-${day}T${hours}:${minutes}`;//menggabungkan ke format datetime
      };

      //isi form dengan data dari api
      setFormData({
        title: survey.title || '', 
        description: survey.description || '',
        status: survey.status || 'draft',
        distribution_type: survey.distribution_type || 'private',
        start_date: formatDateTime(survey.start_date), //ubah format data mulai
        end_date: formatDateTime(survey.end_date), //ubah format tanggal selesai
        team: survey.team || null,//simpan id tim survey
      });
    } catch (err) {
      setError('Gagal mengambil data survey');
      console.error('Error fetching survey:', err);
    } finally {
      setFetchLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target; //mengambil name dan value dari input
    setFormData(prev => ({ //update formData
      ...prev, //mempertahankan data sebelumnya
      [name]: value //ubah hanya field yang di ubah
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); //cegah reload halaman
    setError(null); //reset eror

    //pop up konfirmasi
    const confirmResult = await Swal.fire({
      title: 'Konfirmasi Perubahan',
      text: 'Apakah Anda yakin ingin menyimpan perubahan pada survey ini?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, simpan',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-success-btn',
        cancelButton: 'swal-cancel-btn',
      },
    });

    if (!confirmResult.isConfirmed) return;//jika user batal, hentikan proses
    setLoading(true);//set status loading true selama submit

    try {
      const submitData = { //menyiapkan data untuk dikirim ke api
        ...formData, //ambil semua data dari form
        start_date: formData.start_date || null, //ubah null kalau kosong
        end_date: formData.end_date || null,
        team: formData.team,//id tim
      };

      await surveyAPI.update(id, submitData); //memanggil api
      //pop up berhasil
      await Swal.fire({
        title: 'Berhasil!',
        text: 'Perubahan survey berhasil disimpan.',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
      navigate('/surveys/list');
    } catch (err) {
      //popup eror
      await Swal.fire({
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Terjadi kesalahan saat menyimpan perubahan survey.',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error updating survey:', err);
    } finally {
      setLoading(false);
    }
  };

  if (fetchLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-gray-600">Memuat data survey...</p>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="max-w-4xl mx-auto">
        <Link
          to='/surveys/list'
          className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
        >
          <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
            Kembali ke Daftar Survey
        </Link>
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Edit Survey</h1>
              <p className="mt-1 text-sm text-gray-600">
                Perbarui informasi survey
              </p>
            </div>
          </div>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm">
          <div className="p-6 space-y-6">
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

            {/* Title */}
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-2">
                Judul Survey <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Masukkan judul survey"
              />
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-2">
                Deskripsi
              </label>
              <textarea
                id="description"
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={4}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                placeholder="Masukkan deskripsi survey (opsional)"
              />
            </div>

            {/* Status & Distribution Type */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Status */}
              <div>
                <label htmlFor="status" className="block text-sm font-medium text-gray-700 mb-2">
                  Status <span className="text-red-500">*</span>
                </label>
                <select
                  id="status"
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Aktif</option>
                  <option value="closed">Ditutup</option>
                </select>
              </div>

              {/* Distribution Type */}
              <div>
                <label htmlFor="distribution_type" className="block text-sm font-medium text-gray-700 mb-2">
                  Tipe Distribusi <span className="text-red-500">*</span>
                </label>
                <select
                  id="distribution_type"
                  name="distribution_type"
                  value={formData.distribution_type}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                >
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>

            {/* Start Date & End Date */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Start Date */}
              <div>
                <label htmlFor="start_date" className="block text-sm font-medium text-gray-700 mb-2">
                  Tanggal Mulai
                </label>
                <input
                  type="datetime-local"
                  id="start_date"
                  name="start_date"
                  value={formData.start_date}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>

              {/* End Date */}
              <div>
                <label htmlFor="end_date" className="block text-sm font-medium text-gray-700 mb-2">
                  Tanggal Selesai
                </label>
                <input
                  type="datetime-local"
                  id="end_date"
                  name="end_date"
                  value={formData.end_date}
                  onChange={handleChange}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-lg flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={() => navigate('/surveys/list')}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-400 disabled:cursor-not-allowed"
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
    </DashboardLayout>
  );
};

export default EditSurveyPage;