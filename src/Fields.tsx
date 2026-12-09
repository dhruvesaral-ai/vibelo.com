import { genders, slots, type Enquiry } from './operations'

export function GenderInput({ value, required = false }: { value?: string | null; required?: boolean }) {
  return <label>Gender
    <select name="gender" defaultValue={value ?? ''} required={required}>
      <option value="">Select gender</option>
      {Object.entries(genders).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </label>
}

export function EnquiryFields({ enquiry }: { enquiry?: Enquiry }) {
  return <>
    <div className="field-grid">
      <label>Full name<input name="name" autoComplete="name" defaultValue={enquiry?.name} required maxLength={100} /></label>
      <label>Phone number<input name="phone" type="tel" autoComplete="tel" placeholder="+91 98765 43210" defaultValue={enquiry?.phone} required maxLength={32} /></label>
      <GenderInput value={enquiry?.gender} required />
      <label>Languages you speak<input name="languages" placeholder="Hindi, English" defaultValue={enquiry?.languages.join(', ')} required maxLength={410} /></label>
    </div>
    <fieldset>
      <legend>When are you available? <span>IST</span></legend>
      <p className="hint">Select all the time slots that work for you.</p>
      <div className="slot-grid">
        {Object.entries(slots).map(([key, label]) =>
          <label className="slot" key={key}><input name="slots" type="checkbox" value={key} defaultChecked={enquiry?.slots.includes(key as keyof typeof slots)} />{label}</label>)}
      </div>
    </fieldset>
  </>
}

