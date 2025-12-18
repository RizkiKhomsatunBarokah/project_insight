import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import DashboardLayout from '../components/DashboardLayout';
import { teamAPI, teamMemberAPI, authAPI } from '../services/api';
import Select from "react-select";
import Swal from 'sweetalert2';

const TeamDetailPage = () => {
  const { id } = useParams(); //mengambil paramater id dari url
  const navigate = useNavigate(); //redirect ke halaman lain
  const [team, setTeam] = useState(null); //state untuk menyimpan team
  const [members, setMembers] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true); //state untuk status loading
  const [showAddModal, setShowAddModal] = useState(false); //state untuk menampilkan/menyembunyikan modal tambah anggota
  const [formData, setFormData] = useState({ //menyimpan data form tambah anggota
    user_id: '',
    role: 'manager',
  });
  const [error, setError] = useState(null); //menyimpan pesan eror
  const [currentUser, setCurrentUser] = useState(null); //menyimpan user yang login

  useEffect(() => { //effect yang dijalankan setiap kali id berubah
    fetchTeamData();
  }, [id]);

  const fetchTeamData = async () => { //fungsi untuk mengambil data tim, aggota, user
    try {
      setLoading(true); //aktifkan status loading
      
      // Fetch team detail
      const teamResponse = await teamAPI.getById(id); //ambil data detail tim dari api
      setTeam(teamResponse.data); //simpan data ke state
      
      // Fetch current user profile
      const profileResponse = await authAPI.getProfile(); //ambil data user login
      setCurrentUser(profileResponse.data); //simpan profile user ke state
      
      // Fetch team members
      const membersResponse = await teamMemberAPI.getAll(); //ambil semua data anggota
      const teamMembers = membersResponse.data.filter( //filter hanya anggota tim itu sendiri
        member => member.team === teamResponse.data.name_team
      );
      setMembers(teamMembers); //simpan enggota ke state
      
      // Fetch all users untuk dropdown add member (hanya jika owner)
      if (teamResponse.data.owner === profileResponse.data.username) { //cek user yang login apakah owner
        try {
          const usersResponse = await authAPI.getUsers();//ambil semua user
          setUsers(usersResponse.data); //simpan daftar user ke state
        } catch (userErr) {
          console.error('Error fetching users:', userErr); //log eror jika gagal ambil user
          setUsers([]); //kosongkan daftar user
        }
      }
      
      setError(null); //reset eror jika ukses
    } catch (err) {
      setError('Gagal mengambil data tim');
      console.error('Error fetching team data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault(); //cegah reload page
    try {
      await teamMemberAPI.create({ //memanggil api untuk membuat anggota tim member
        ...formData, //ambil data dari form
        team_id: parseInt(id), //tambahkan id team
      });
      setShowAddModal(false); //tutup modal setelah berhasil
      setFormData({ user_id: '', role: 'manager' }); //reset form
      fetchTeamData(); //refresh data tim
      await Swal.fire({ //popup berhasil
        title: 'Berhasil!',
        text: 'Anggota berhasil ditambahkan ke tim ',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
    } catch (err) {
      Swal.fire({ //popup gagal
        title: 'Gagal!',
        text: err.response?.data?.detail || 'Gagal menambahkan anggota',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error adding member:', err);
    }
  };

  const handleUpdateRole = async (memberId, newRole) => {
    const confirm = await Swal.fire({ //popup konfrimasi untuk ubah role tim member
      title: 'Ubah Role?',
      text: `Anda yakin ingin mengubah role anggota ini menjadi ${newRole}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Ya, Ubah',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-success-btn',
        cancelButton: 'swal2-cancel',
      },
    });
    
    if (!confirm.isConfirmed) return;//jika user klik batal maka hentikan proses

    try {
      await teamMemberAPI.update(memberId, { role: newRole }); //emamnggil api update role
      fetchTeamData();//refresh data setelah berhasil
      Swal.fire({ //popup berhasil
        title: 'Berhasil!',
        text: 'Role anggota berhasil diperbarui ',
        icon: 'success',
        confirmButtonText: 'OK',
        customClass: {
          confirmButton: 'swal-success-btn',
        },
      });
    } catch (err) {
      Swal.fire({ //popup gagal
        title: 'Gagal!',
        text: 'Tidak dapat mengubah role anggota',
        icon: 'error',
        confirmButtonText: 'Tutup',
        customClass: {
          confirmButton: 'swal-error-btn',
        },
      });
      console.error('Error updating role:', err);
    }
  };

  const handleRemoveMember = async (memberId) => {
    const confirm = await Swal.fire({ //popup konfirmasi untuk menghapus memebr tim
      title: 'Hapus Anggota?',
      text: 'Apakah Anda yakin ingin menghapus anggota ini dari tim?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Ya, Hapus',
      cancelButtonText: 'Batal',
      customClass: {
        confirmButton: 'swal-error-btn',
        cancelButton: 'swal2-cancel',
      },
    });
    if (!confirm.isConfirmed) return; //jika user klik batal maka hentikan proses

    try {
        await teamMemberAPI.delete(memberId); //memanggil api delete tim member
        fetchTeamData();//refresh halaman
        Swal.fire({//popup berhasil
          title: 'Berhasil!',
          text: 'Anggota telah dihapus dari tim.',
          icon: 'success',
          confirmButtonText: 'OK',
          customClass: {
            confirmButton: 'swal-success-btn',
          },
        });
      } catch (err) {
        Swal.fire({ //popup gagal
          title: 'Gagal!',
          text: 'Tidak dapat menghapus anggota',
          icon: 'error',
          confirmButtonText: 'Tutup',
          customClass: {
            confirmButton: 'swal-error-btn',
          },
        });
        console.error('Error removing member:', err);
      }
  };

  const getRoleBadge = (role) => {//menentukan warna badge
    const badges = {
      owner: 'bg-purple-100 text-purple-800',
      manager: 'bg-blue-100 text-blue-800',
      integrator: 'bg-green-100 text-green-800',
    };
    return badges[role] || 'bg-gray-100 text-gray-800';
  };

  const getRoleLabel = (role) => { //menampilkan label role dalam teks rapih
    const labels = {
      owner: 'Owner',
      manager: 'Manager',
      integrator: 'Integrator',
    };
    return labels[role] || role;
  };

  // Cek apakah current user adalah owner
  const isOwner = () => {
    return team && currentUser && team.owner === currentUser.username;
  };

  if (loading) {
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

  if (!team) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-gray-500">Tim tidak ditemukan</p>
          <Link to="/teams" className="text-indigo-600 hover:text-indigo-800 mt-4 inline-block">
            Kembali ke Daftar Tim
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <Link
        to="/teams"
        className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-3"
      >
        <svg className="w-5 h-5 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Kembali ke Daftar Tim
      </Link>
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <div className="flex items-center space-x-3">
              <h1 className="text-2xl font-bold text-gray-900">{team.name_team}</h1>
              {isOwner() ? (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-green-100 text-green-800">
                  Owner
                </span>
              ) : (
                <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-medium bg-blue-100 text-blue-800">
                  Member
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-600">
              Owner: {team.owner}
            </p>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="bg-red-50 border-l-4 border-red-400 p-4 rounded">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* Members Section */}
        <div className="bg-white shadow-sm rounded-lg">
          <div className="px-6 py-4 border-b border-gray-200">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Anggota Tim</h2>
                <p className="text-sm text-gray-600">
                  {isOwner() ? 'Kelola anggota dan role mereka' : 'Daftar anggota tim'}
                </p>
              </div>
              {/* Tombol tambah anggota hanya muncul jika user adalah owner */}
              {isOwner() && (
                <button
                  onClick={() => setShowAddModal(true)}
                  className="inline-flex items-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  Tambah Anggota
                </button>
              )}
            </div>
          </div>

          {/* Members List */}
          <div className="divide-y divide-gray-200">
            {members.length === 0 ? (
              <div className="p-12 text-center">
                <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <h3 className="mt-2 text-sm font-medium text-gray-900">Belum ada anggota</h3>
                <p className="mt-1 text-sm text-gray-500">
                  {isOwner() ? 'Mulai dengan menambahkan anggota pertama.' : 'Tim ini belum memiliki anggota.'}
                </p>
              </div>
            ) : (
              members.map((member) => (
                <div key={member.id} className="px-6 py-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center">
                        <span className="text-indigo-600 font-semibold">
                          {member.user.charAt(0).toUpperCase()}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{member.user}</p>
                        <p className="text-sm text-gray-500">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${getRoleBadge(member.role)}`}>
                            {getRoleLabel(member.role)}
                          </span>
                        </p>
                      </div>
                    </div>
                    
                    {/* Action buttons hanya muncul jika user adalah owner */}
                    {isOwner() && (
                      <div className="flex items-center space-x-3">
                        <select
                          value={member.role}
                          onChange={(e) => handleUpdateRole(member.id, e.target.value)}
                          className={`px-3 py-1 rounded-full text-sm font-medium border-0 focus:ring-2 focus:ring-indigo-500 ${getRoleBadge(member.role)}`}
                        >
                          <option value="manager">Manager</option>
                          <option value="integrator">Integrator</option>
                        </select>
                        
                        <button
                          onClick={() => handleRemoveMember(member.id)}
                          className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Hapus anggota"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Add Member Modal - hanya muncul jika owner */}
        {showAddModal && isOwner() && (
          <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="flex items-center justify-center min-h-screen px-4 pt-4 pb-20 text-center sm:p-0">
              <div className="fixed inset-0 transition-opacity bg-gray-500 bg-opacity-75" onClick={() => setShowAddModal(false)}></div>
              
              <div className="inline-block w-full max-w-md p-6 my-8 overflow-hidden text-left align-middle transition-all transform bg-white shadow-xl rounded-lg">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">Tambah Anggota Tim</h3>
                  <button
                    onClick={() => setShowAddModal(false)}
                    className="text-gray-400 hover:text-gray-500"
                  >
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>

                <form onSubmit={handleAddMember} className="space-y-4">
                  {/* Select User */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Pilih User <span className="text-red-500">*</span>
                    </label>
                    <Select
                      options={users.map((user) => ({
                        value: user.id,
                        label: user.username, // tampilkan username saja
                      }))}
                      value={
                        users
                          .map((user) => ({
                            value: user.id,
                            label: user.username,
                          }))
                          .find((option) => option.value === formData.user_id) || null
                      }
                      onChange={(selectedOption) =>
                        setFormData({ ...formData, user_id: selectedOption ? selectedOption.value : "" })
                      }
                      placeholder="Pilih user..."
                      isSearchable
                      className="text-sm"
                      styles={{
                        menuPortal: (base) => ({ ...base, zIndex: 9999 }), // biar dropdown muncul di atas modal
                      }}
                      menuPortalTarget={document.body}
                    />
                  </div>

                  {/* Select Role */}
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Role <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={formData.role}
                      onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                      required
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="integrator">Integrator</option>
                      <option value="manager">Manager</option>
                    </select>
                  </div>

                  {/* Buttons */}
                  <div className="flex space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={() => setShowAddModal(false)}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700"
                    >
                      Tambah
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TeamDetailPage;