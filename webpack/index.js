
import { DateTime } from "luxon"
import Swal from "sweetalert2-optimized"
import SearchBar from "./searchBar"
import Calendar from "./calendar"
import Page from "./page"
import RedCap from "./redcap"
import "./printing"
import "./style.less"

// Helper: Match browser timezone by exact name OR winter/summer offset & DST equivalence
function matchTimezone(browserTz, configuredTimezones) {
    if (!configuredTimezones || configuredTimezones.length === 0) return null

    // 1. Direct name match (e.g. America/Juneau === America/Juneau)
    const exact = configuredTimezones.find(tz => tz.value === browserTz)
    if (exact) return exact

    // 2. Winter (Jan) and Summer (Jul) offset match (e.g. America/Yakutat matches America/Juneau)
    try {
        const year = new Date().getFullYear()
        const bJan = DateTime.utc(year, 1, 15).setZone(browserTz).offset
        const bJul = DateTime.utc(year, 7, 15).setZone(browserTz).offset

        const match = configuredTimezones.find(tz => {
            return DateTime.utc(year, 1, 15).setZone(tz.value).offset === bJan &&
                   DateTime.utc(year, 7, 15).setZone(tz.value).offset === bJul
        })
        if (match) return match
    } catch (e) {}

    return null
}

// Check and handle user timezone if timezones are setup on the calendar
if (RedCap.timezones && RedCap.timezones.length > 1) {
    try {
        const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone
        const storedTz = RedCap.user?.timezone || localStorage.getItem("sc_user_timezone")
        const storedBrowserTz = RedCap.user?.browserTimezone || localStorage.getItem("sc_browser_timezone")
        const matched = matchTimezone(browserTz, RedCap.timezones)

        if (matched) {
            const hasChanged = storedTz ? (matched.value !== storedTz) : (matched.value !== RedCap.timezones[0].value)

            Page.tz = Page.tz || matched.value

            // Persist setting to server and local storage
            RedCap.ajax("set-user-setting", {
                settings: { "default-timezone": matched.value, "browser-timezone": browserTz }
            })
            localStorage.setItem("sc_user_timezone", matched.value)
            localStorage.setItem("sc_browser_timezone", browserTz)
            if (RedCap.user) {
                RedCap.user.timezone = matched.value
                RedCap.user.browserTimezone = browserTz
            }

            if (hasChanged) {
                Swal.fire({
                    title: `<div class="mb-2"><i class="fas fa-clock fa-2x text-primary"></i></div><div>${RedCap.tt("tz_modal_header")}</div>`,
                    html: RedCap.tt("tz_changed_msg", matched.label || matched.value),
                    confirmButtonColor: RedCap.btn_color,
                    confirmButtonText: RedCap.tt("btn_got_it") || "Got it"
                })
            }
        } else {
            // Unconfigured timezone detected
            const fallbackTz = storedTz || RedCap.timezones[0].value
            Page.tz = Page.tz || fallbackTz
            const activeLabel = (RedCap.timezones.find(tz => tz.value === Page.tz) || RedCap.timezones[0]).label

            // If browser timezone changed or first visit, show warning once
            if (!storedBrowserTz || browserTz !== storedBrowserTz) {
                RedCap.ajax("set-user-setting", {
                    settings: { "browser-timezone": browserTz }
                })
                localStorage.setItem("sc_browser_timezone", browserTz)
                if (RedCap.user) RedCap.user.browserTimezone = browserTz

                Swal.fire({
                    title: `<div class="mb-2"><i class="fas fa-clock fa-2x text-warning"></i></div><div>${RedCap.tt("tz_modal_header")}</div>`,
                    html: RedCap.tt("tz_unmatched_msg", browserTz, activeLabel),
                    confirmButtonColor: RedCap.btn_color,
                    confirmButtonText: RedCap.tt("btn_got_it") || "Got it"
                })
            }
        }
    } catch (e) {
        Page.tz = Page.tz || RedCap.timezones[0].value
    }
}

$.getElementsByClassName(`type-${Page.type}`)[0].classList.add('active')
Calendar.init()
$.getElementById("content").classList.remove("d-none")
$.getElementById("pageMenu").classList.remove("d-none")
Calendar.render()
SearchBar.init()

// Setup Timezone Picker
if (RedCap.timezones.length > 1) {
    const el = $.getElementById("timezonePicker")
    el.style.display = "inline-block"
    const tzPicker = el.getElementsByTagName("select")[0]
    RedCap.timezones.forEach(tz => {
        const option = document.createElement("option")
        option.value = tz.value
        option.textContent = tz.label
        tzPicker.appendChild(option)
    })
    $.getElementByClassName("fc-header-toolbar").style.marginBottom = "2em"
    const subSummary = $.getElementById("subjectSummary")
    if (subSummary) subSummary.classList.add("has-tz-picker")
    tzPicker.value = Page.tz || RedCap.timezones[0].value
    tzPicker.addEventListener("change", (e) => {
        const selectedTz = e.target.value
        RedCap.ajax("set-user-setting", {
            settings: { "default-timezone": selectedTz }
        })
        localStorage.setItem("sc_user_timezone", selectedTz)
        const params = new URLSearchParams(window.location.search)
        params.set("tz", selectedTz)
        window.location.search = params.toString()
    })
}