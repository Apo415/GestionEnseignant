// frontend/src/components/UI/DatePickerInput.jsx

import { useState, useRef, useEffect } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

const DatePickerInput = ({
  value,
  onChange,
  max,
  disabled = false,
  error = false,
  placeholder = 'Sélectionner une date…'
}) => {
  const [showCalendar, setShowCalendar] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(
    value ? new Date(value) : new Date()
  );
  const calendarRef = useRef(null);

  // Format date en français
  const formatDate = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleDateString('fr-FR');
  };

  // Générer les jours du mois
  const getDaysInMonth = (date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const daysInMonth = lastDay.getDate();
    const startingDayOfWeek = firstDay.getDay();

    const days = [];
    // Jours du mois précédent (grisés)
    for (let i = startingDayOfWeek - 1; i >= 0; i--) {
      const prevDate = new Date(year, month, -i);
      days.push({ date: prevDate, currentMonth: false });
    }
    // Jours du mois courant
    for (let i = 1; i <= daysInMonth; i++) {
      days.push({ date: new Date(year, month, i), currentMonth: true });
    }
    // Jours du mois suivant (grisés)
    const remainingDays = 42 - days.length; // 6 semaines × 7 jours
    for (let i = 1; i <= remainingDays; i++) {
      const nextDate = new Date(year, month + 1, i);
      days.push({ date: nextDate, currentMonth: false });
    }
    return days;
  };

  const handleSelectDate = (date) => {
    const dateStr = date.toISOString().split('T')[0];
    onChange({ target: { name: 'date_cours', value: dateStr } });
    setShowCalendar(false);
    // Mettre à jour le mois affiché
    setCurrentMonth(date);
  };

  const handlePrevMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1));
  };

  // Fermer le calendrier au clic extérieur
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (calendarRef.current && !calendarRef.current.contains(event.target)) {
        setShowCalendar(false);
      }
    };

    if (showCalendar) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showCalendar]);

  const days = getDaysInMonth(currentMonth);
  const monthName = currentMonth.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });

  return (
    <div className="relative" ref={calendarRef}>
      <div className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border-2 transition-all
        ${disabled ? 'bg-slate-50 opacity-50 cursor-not-allowed' : 'bg-white cursor-pointer hover:border-slate-300'}
        ${error ? 'border-red-400' : 'border-slate-200'}
        ${showCalendar ? 'border-blue-500' : ''}`}
        onClick={() => !disabled && setShowCalendar(!showCalendar)}>
        <Calendar size={16} className="text-slate-400 shrink-0" />
        <input
          type="text"
          readOnly
          value={formatDate(value)}
          placeholder={placeholder}
          disabled={disabled}
          className="flex-1 bg-transparent outline-none text-sm text-slate-700 placeholder-slate-400 cursor-pointer"
        />
        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChange({ target: { name: 'date_cours', value: '' } });
            }}
            className="p-1 hover:bg-slate-100 rounded-md text-slate-400 hover:text-slate-600">
            <X size={14} />
          </button>
        )}
      </div>

      {/* Calendrier popup */}
      {showCalendar && !disabled && (
        <div className="absolute top-full left-0 z-50 mt-2 bg-white border border-slate-200 rounded-xl shadow-dropdown p-4 min-w-72">
          {/* En-tête avec navigation */}
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={handlePrevMonth}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors">
              <ChevronLeft size={18} />
            </button>
            <h3 className="text-sm font-bold text-slate-700 capitalize">{monthName}</h3>
            <button
              type="button"
              onClick={handleNextMonth}
              className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-500 transition-colors">
              <ChevronRight size={18} />
            </button>
          </div>

          {/* Jours de la semaine */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((day, i) => (
              <div key={i} className="text-center text-xs font-bold text-slate-400 py-2">
                {day}
              </div>
            ))}
          </div>

          {/* Grille des jours */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((dayObj, i) => {
              const dateStr = dayObj.date.toISOString().split('T')[0];
              const isSelected = dateStr === value;
              const isCurrentMonth = dayObj.currentMonth;
              const isDisabledDate = max && dateStr > max;
              const isToday = dateStr === new Date().toISOString().split('T')[0];

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => !isDisabledDate && handleSelectDate(dayObj.date)}
                  disabled={isDisabledDate}
                  className={`py-2 rounded-lg text-sm font-medium transition-all
                    ${isDisabledDate ? 'text-slate-300 opacity-50 cursor-not-allowed' : ''}
                    ${isSelected ? 'bg-blue-500 text-white font-bold' : isToday && isCurrentMonth ? 'bg-blue-100 text-blue-700 font-semibold' : !isCurrentMonth ? 'text-slate-400 hover:text-slate-600 hover:bg-slate-100' : 'text-slate-700 hover:bg-slate-100'}
                  `}>
                  {dayObj.date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-500 text-center">
            Cliquez sur une date pour la sélectionner
          </div>
        </div>
      )}
    </div>
  );
};

export default DatePickerInput;
