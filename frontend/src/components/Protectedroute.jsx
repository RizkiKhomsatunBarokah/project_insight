import { Navigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { teamMemberAPI, teamAPI } from '../services/api';

const ProtectedRoute = ({ children, allowedRoles = [] }) => { //deklarasi komponen ProtectedRoute yang menerima children (halaman yang di lindungi) dan allowedRoles (daftar role yang boleh meng akses)
  const [loading, setLoading] = useState(true); //untuk menampilkan loading saat proses
  const [userRole, setUserRole] = useState(null); //menyimpan role user
  const token = localStorage.getItem('access_token'); //mengambil token dari localstorage

  useEffect(() => { //efek dijalankan saat komponen pertama kali di render 
    if (!token) { //jika tidak ada token
      setLoading(false); //loading di matikan
      return;
    }

    //fungsi untuk ngecek role user
    const checkUserRole = async () => {
      try {
        const [teamsRes, membersRes] = await Promise.all([ //menjalankan 2 request api sekaligus
          teamAPI.getAll(),
          teamMemberAPI.getAll()
        ]);
        //pastikan data tim berbentuk array
        const teams = Array.isArray(teamsRes.data) ? teamsRes.data : teamsRes.data.results || []; 
        const members = Array.isArray(membersRes.data) ? membersRes.data : membersRes.data.results || []; 
        
        const username = localStorage.getItem('username'); //mengambil username yang login

        // Cek role dari team members dulu
        const memberRoles = members //ambil semua role user dari daftar anggota
          .filter(m => m.user === username) //filter hanya milik user yang login
          .map(m => m.role); //ambil hanya field role

        // Cek apakah user adalah owner
        const isOwner = teams.some(team => team.owner === username);

        // Tentukan role dengan prioritas: manager > owner > integrator > respondent
        if (memberRoles.includes('manager')) {
          setUserRole('manager');
        } else if (isOwner) {
          setUserRole('owner');
        } else if (memberRoles.includes('integrator')) {
          setUserRole('integrator');
        } else if (memberRoles.includes('respondent')) {
          setUserRole('respondent');
        } else {
          // Jika tidak ada role tapi ada token, berarti user authenticated
          setUserRole('authenticated');
        }

        console.log('User role detected:', { //log hasil pemeriksaan role
          username,
          isOwner,
          memberRoles,
          finalRole: memberRoles.includes('manager') ? 'manager' : 
                     isOwner ? 'owner' : 
                     memberRoles.includes('integrator') ? 'integrator' : 
                     memberRoles.includes('respondent') ? 'respondent' : 'authenticated'
        });

      } catch (error) {
        console.error('Error checking user role:', error);
        // Jika error tapi ada token, set sebagai authenticated
        setUserRole('authenticated');
      } finally {
        setLoading(false);
      }
    };

    checkUserRole(); //memanggil fungsi checkUserRole()
  }, [token]);

  if (!token) { //jika tidak ada token 
    return <Navigate to="/login" replace />; //redirect ke halaman login
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <svg className="animate-spin h-10 w-10 text-indigo-600 mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          <p className="mt-4 text-gray-600">Memeriksa akses...</p>
        </div>
      </div>
    );
  }

  // Jika allowedRoles kosong, berarti semua authenticated user bisa akses
  if (allowedRoles.length === 0) {
    return children;
  }

  // Cek apakah user role termasuk dalam allowedRoles
  if (userRole && allowedRoles.includes(userRole)) {
    console.log('Access granted:', { userRole, allowedRoles });
    return children;
  }

  // Jika tidak punya akses, redirect ke forbidden page
  console.log('Access denied:', { userRole, allowedRoles });
  return <Navigate to="/forbidden" replace />;
};

export default ProtectedRoute;