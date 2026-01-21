import React, { useState, useEffect } from 'react';
import { Calendar, Plus, Trash2, TrendingUp, Moon } from 'lucide-react';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { supabase } from './supabaseClient';

const LifestyleTracker = () => {
  const [habits, setHabits] = useState([]);
  const [trackedData, setTrackedData] = useState({});
  const [newHabitName, setNewHabitName] = useState('');
  const today = new Date();
  const [selectedDate, setSelectedDate] = useState(today);
  const [view, setView] = useState('day');
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);

  const months = ['January', 'February', 'March', 'April', 'May', 'June', 
                  'July', 'August', 'September', 'October', 'November', 'December'];

  // Simple auth - generate or retrieve user ID
  useEffect(() => {
    let uid = localStorage.getItem('lifestyle_user_id');
    if (!uid) {
      uid = 'user_' + Math.random().toString(36).substr(2, 9);
      localStorage.setItem('lifestyle_user_id', uid);
    }
    setUserId(uid);
  }, []);

  // Load habits from database
  useEffect(() => {
    if (!userId) return;
    
    const loadHabits = async () => {
      const { data, error } = await supabase
        .from('habits')
        .select('*')
        .eq('user_id', userId);
      
      if (error) {
        console.error('Error loading habits:', error);
        return;
      }
      
      // Check if Sleep Schedule exists
      const hasSleepSchedule = data?.some(h => h.id === 'sleep');
      
      if (data && data.length > 0) {
        // If Sleep Schedule is missing, add it back
        if (!hasSleepSchedule) {
          const sleepHabit = { 
            id: 'sleep', 
            name: 'Sleep Schedule', 
            color: '#8b5cf6', 
            user_id: userId 
          };
          await supabase.from('habits').insert([sleepHabit]);
          setHabits([sleepHabit, ...data]);
        } else {
          setHabits(data);
        }
      } else {
        // Create default sleep habit if no habits exist
        const defaultHabit = { 
          id: 'sleep', 
          name: 'Sleep Schedule', 
          color: '#8b5cf6', 
          user_id: userId 
        };
        const { error: insertError } = await supabase
          .from('habits')
          .insert([defaultHabit]);
        
        if (!insertError) {
          setHabits([defaultHabit]);
        }
      }
      setLoading(false);
    };
    
    loadHabits();
  }, [userId]);

  // Load tracked data from database
  useEffect(() => {
    if (!userId) return;
    
    const loadTrackedData = async () => {
      const { data, error } = await supabase
        .from('tracked_data')
        .select('*')
        .eq('user_id', userId);
      
      if (error) {
        console.error('Error loading tracked data:', error);
        return;
      }
      
      const formatted = {};
      data.forEach(item => {
        if (!formatted[item.date]) formatted[item.date] = {};
        formatted[item.date][item.habit_id] = item.completed;
      });
      setTrackedData(formatted);
    };
    
    loadTrackedData();
  }, [userId]);

  const addHabit = async () => {
    if (!newHabitName.trim() || !userId) return;
    
    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6'];
    const newHabit = {
      id: `habit_${Date.now()}`,
      name: newHabitName.trim(),
      color: colors[habits.length % colors.length],
      user_id: userId
    };
    
    const { error } = await supabase.from('habits').insert([newHabit]);
    if (error) {
      console.error('Error adding habit:', error);
      return;
    }
    
    setHabits([...habits, newHabit]);
    setNewHabitName('');
  };

  const removeHabit = async (id) => {
    if (id === 'sleep' || !userId) return;
    
    await supabase.from('habits').delete().eq('id', id).eq('user_id', userId);
    await supabase.from('tracked_data').delete().eq('habit_id', id).eq('user_id', userId);
    
    setHabits(habits.filter(h => h.id !== id));
    const newData = { ...trackedData };
    Object.keys(newData).forEach(date => {
      delete newData[date][id];
    });
    setTrackedData(newData);
  };

  const toggleHabit = async (date, habitId) => {
    if (!userId) return;
    
    const dateKey = date.toISOString().split('T')[0];
    const currentValue = trackedData[dateKey]?.[habitId] || false;
    const newValue = !currentValue;
    
    const { error } = await supabase
      .from('tracked_data')
      .upsert({
        user_id: userId,
        date: dateKey,
        habit_id: habitId,
        completed: newValue
      }, {
        onConflict: 'user_id,date,habit_id'
      });
    
    if (error) {
      console.error('Error toggling habit:', error);
      return;
    }
    
    const newData = { ...trackedData };
    if (!newData[dateKey]) newData[dateKey] = {};
    newData[dateKey][habitId] = newValue;
    setTrackedData(newData);
  };

  const getDateKey = (date) => date.toISOString().split('T')[0];

  const getDayProgress = (date) => {
    const dateKey = getDateKey(date);
    const dayData = trackedData[dateKey] || {};
    const completed = Object.values(dayData).filter(Boolean).length;
    const progress = habits.length > 0 ? (completed / habits.length) * 100 : 0;
    return Math.min(progress, 100); // Cap at 100%
  };

  const getWeekData = () => {
    const weekData = [];
    const currentDate = new Date(selectedDate);
    const dayOfWeek = currentDate.getDay();
    const monday = new Date(currentDate);
    monday.setDate(currentDate.getDate() - (dayOfWeek === 0 ? 6 : dayOfWeek - 1));

    for (let i = 0; i < 7; i++) {
      const date = new Date(monday);
      date.setDate(monday.getDate() + i);
      const dateKey = getDateKey(date);
      const dayData = trackedData[dateKey] || {};
      const completed = Object.values(dayData).filter(Boolean).length;
      const progress = habits.length > 0 ? (completed / habits.length) * 100 : 0;
      
      weekData.push({
        day: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i],
        progress: Math.min(Math.round(progress), 100), // Cap at 100%
        date: date.getDate()
      });
    }
    return weekData;
  };

  const getMonthData = () => {
    const monthData = [];
    const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(selectedYear, selectedMonth, day);
      const dateKey = getDateKey(date);
      const dayData = trackedData[dateKey] || {};
      const completed = Object.values(dayData).filter(Boolean).length;
      const progress = habits.length > 0 ? (completed / habits.length) * 100 : 0;
      
      monthData.push({
        day: day,
        progress: Math.min(Math.round(progress), 100) // Cap at 100%
      });
    }
    return monthData;
  };

  const getYearData = () => {
    const yearData = [];
    for (let month = 0; month < 12; month++) {
      const daysInMonth = new Date(selectedYear, month + 1, 0).getDate();
      let totalProgress = 0;
      let daysWithData = 0;

      for (let day = 1; day <= daysInMonth; day++) {
        const date = new Date(selectedYear, month, day);
        const dateKey = getDateKey(date);
        const dayData = trackedData[dateKey] || {};
        const completed = Object.values(dayData).filter(Boolean).length;
        if (habits.length > 0) {
          totalProgress += (completed / habits.length) * 100;
          daysWithData++;
        }
      }

      const avgProgress = daysWithData > 0 ? totalProgress / daysWithData : 0;
      yearData.push({
        month: months[month].substring(0, 3),
        progress: Math.min(Math.round(avgProgress), 100) // Cap at 100%
      });
    }
    return yearData;
  };

  const getDaysInMonth = (month, year) => new Date(year, month + 1, 0).getDate();

  const renderCalendar = () => {
    const daysInMonth = getDaysInMonth(selectedMonth, selectedYear);
    const firstDay = new Date(selectedYear, selectedMonth, 1).getDay();
    const adjustedFirstDay = firstDay === 0 ? 6 : firstDay - 1;
    const days = [];

    for (let i = 0; i < adjustedFirstDay; i++) {
      days.push(<div key={`empty-${i}`} className="aspect-square"></div>);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const date = new Date(selectedYear, selectedMonth, day);
      const progress = getDayProgress(date);
      const isToday = date.toDateString() === selectedDate.toDateString();

      days.push(
        <div
          key={day}
          onClick={() => setSelectedDate(date)}
          className={`aspect-square border rounded-lg p-1 cursor-pointer transition-all ${
            isToday ? 'ring-2 ring-blue-500 bg-blue-50' : 'hover:bg-gray-50'
          }`}
        >
          <div className="text-xs font-medium text-gray-700">{day}</div>
          <div className="mt-1">
            <div className="w-full bg-gray-200 rounded-full h-1.5">
              <div
                className="bg-gradient-to-r from-blue-500 to-purple-500 h-1.5 rounded-full transition-all"
                style={{ width: `${progress}%` }}
              ></div>
            </div>
          </div>
        </div>
      );
    }

    return days;
  };

  const changeMonth = (direction) => {
    let newMonth = selectedMonth + direction;
    let newYear = selectedYear;
    
    if (newMonth > 11) {
      newMonth = 0;
      newYear++;
    } else if (newMonth < 0) {
      newMonth = 11;
      newYear--;
    }
    
    setSelectedMonth(newMonth);
    setSelectedYear(newYear);
  };

  const changeYear = (direction) => {
    setSelectedYear(selectedYear + direction);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 flex items-center justify-center">
        <div className="text-xl font-semibold text-purple-600">Loading your tracker...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-purple-50 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl shadow-xl p-6 mb-6">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <Calendar className="w-8 h-8 text-purple-600" />
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent">
                Lifestyle Tracker
              </h1>
            </div>
            <div className="text-sm text-gray-500">User ID: {userId?.substring(0, 10)}...</div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mb-6">
            <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl p-4">
              <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <Moon className="w-5 h-5" />
                Your Habits
              </h2>
              <div className="space-y-2 mb-4">
                {habits.map(habit => (
                  <div key={habit.id} className="flex items-center justify-between bg-white rounded-lg p-3">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: habit.color }}></div>
                      <span className="font-medium">{habit.name}</span>
                    </div>
                    {habit.id !== 'sleep' && (
                      <button onClick={() => removeHabit(habit.id)} className="text-red-500 hover:text-red-700">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newHabitName}
                  onChange={(e) => setNewHabitName(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && addHabit()}
                  placeholder="Add new habit..."
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none"
                />
                <button
                  onClick={addHabit}
                  className="px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-500 text-white rounded-lg hover:from-blue-600 hover:to-purple-600 transition-all"
                >
                  <Plus className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-blue-50 rounded-xl p-4">
              <h2 className="text-lg font-semibold mb-3">
                {selectedDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </h2>
              <div className="space-y-2">
                {habits.map(habit => {
                  const dateKey = getDateKey(selectedDate);
                  const isChecked = trackedData[dateKey]?.[habit.id] || false;
                  return (
                    <label key={habit.id} className="flex items-center gap-3 bg-white rounded-lg p-3 cursor-pointer hover:bg-gray-50 transition-all">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleHabit(selectedDate, habit.id)}
                        className="w-5 h-5 rounded border-gray-300 text-purple-600 focus:ring-purple-500"
                      />
                      <span className="font-medium">{habit.name}</span>
                    </label>
                  );
                })}
              </div>
              <div className="mt-4 p-3 bg-white rounded-lg">
                <div className="flex justify-between items-center mb-2">
                  <span className="text-sm font-medium">Day Progress</span>
                  <span className="text-sm font-bold text-purple-600">{Math.round(getDayProgress(selectedDate))}%</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-3">
                  <div
                    className="bg-gradient-to-r from-blue-500 to-purple-500 h-3 rounded-full transition-all"
                    style={{ width: `${getDayProgress(selectedDate)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setView('day')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${view === 'day' ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              Week
            </button>
            <button
              onClick={() => setView('month')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${view === 'month' ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              Month
            </button>
            <button
              onClick={() => setView('year')}
              className={`px-4 py-2 rounded-lg font-medium transition-all ${view === 'year' ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
            >
              Year
            </button>
          </div>

          {view === 'day' && (
            <div className="bg-white rounded-xl p-4 border border-gray-200">
              <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-purple-600" />
                Week Progress
              </h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={getWeekData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="progress" fill="url(#colorGradient)" radius={[8, 8, 0, 0]} />
                  <defs>
                    <linearGradient id="colorGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {view === 'month' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => changeMonth(-1)}
                  className="px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all"
                >
                  ← Prev
                </button>
                <h3 className="text-xl font-bold">{months[selectedMonth]} {selectedYear}</h3>
                <button
                  onClick={() => changeMonth(1)}
                  className="px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all"
                >
                  Next →
                </button>
              </div>
              <div className="grid grid-cols-7 gap-2 mb-4">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => (
                  <div key={day} className="text-center font-semibold text-sm text-gray-600">
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-2">
                {renderCalendar()}
              </div>
              <div className="mt-6 bg-white rounded-xl p-4 border border-gray-200">
                <h4 className="text-lg font-semibold mb-4">Month Overview</h4>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={getMonthData()}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="day" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Line type="monotone" dataKey="progress" stroke="#8b5cf6" strokeWidth={2} dot={{ fill: '#8b5cf6' }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {view === 'year' && (
            <div className="bg-white rounded-xl p-4 border border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <button
                  onClick={() => changeYear(-1)}
                  className="px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all"
                >
                  ← {selectedYear - 1}
                </button>
                <h3 className="text-lg font-semibold flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-purple-600" />
                  {selectedYear} Year Overview
                </h3>
                <button
                  onClick={() => changeYear(1)}
                  className="px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 transition-all"
                >
                  {selectedYear + 1} →
                </button>
              </div>
              <ResponsiveContainer width="100%" height={350}>
                <BarChart data={getYearData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="month" />
                  <YAxis domain={[0, 100]} />
                  <Tooltip />
                  <Bar dataKey="progress" fill="url(#yearGradient)" radius={[8, 8, 0, 0]} />
                  <defs>
                    <linearGradient id="yearGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#3b82f6" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LifestyleTracker;