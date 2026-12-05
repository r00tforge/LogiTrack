# LogiTrack API smoke test
# Run after starting the Spring Boot backend on http://localhost:8080.
# Usage: powershell -ExecutionPolicy Bypass -File smoke-test.ps1
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:8080/api'
$stamp = Get-Date -Format 'HHmmss'
$script:pass = 0
$script:fail = 0

function Call-Api {
    param([string]$Method, [string]$Path, $Body = $null)
    $params = @{ Uri = "$base$Path"; Method = $Method; UseBasicParsing = $true; TimeoutSec = 25 }
    if ($null -ne $Body) {
        $params.ContentType = 'application/json'
        $params.Body = ($Body | ConvertTo-Json -Depth 10)
    }
    try {
        $r = Invoke-WebRequest @params
        return @{ Status = [int]$r.StatusCode; Body = $r.Content }
    }
    catch {
        $resp = $_.Exception.Response
        if ($null -eq $resp) { throw }
        $reader = New-Object System.IO.StreamReader($resp.GetResponseStream())
        $text = $reader.ReadToEnd()
        return @{ Status = [int]$resp.StatusCode; Body = $text }
    }
}

function Check {
    param([string]$Name, [bool]$Condition, [string]$Detail = '')
    if ($Condition) {
        $script:pass++
        Write-Host "PASS  $Name" -ForegroundColor Green
    }
    else {
        $script:fail++
        Write-Host "FAIL  $Name  $Detail" -ForegroundColor Red
    }
}

function Json($res) { if ([string]::IsNullOrWhiteSpace($res.Body)) { return $null }; return $res.Body | ConvertFrom-Json }

Write-Host "`n== Read endpoints ==" -ForegroundColor Cyan
$customers = Call-Api GET '/customers';       Check 'GET /customers' ($customers.Status -eq 200) "status=$($customers.Status)"
$drivers = Call-Api GET '/drivers';           Check 'GET /drivers' ($drivers.Status -eq 200) "status=$($drivers.Status)"
$hubs = Call-Api GET '/hubs';                 Check 'GET /hubs' ($hubs.Status -eq 200) "status=$($hubs.Status)"
$shipments = Call-Api GET '/shipments';       Check 'GET /shipments' ($shipments.Status -eq 200) "status=$($shipments.Status)"
$events = Call-Api GET '/tracking-events';    Check 'GET /tracking-events' ($events.Status -eq 200) "status=$($events.Status)"
$dash = Call-Api GET '/shipments/dashboard';  Check 'GET /shipments/dashboard' ($dash.Status -eq 200) "status=$($dash.Status)"
$dashBody = Json $dash
Check 'Dashboard reports overdueCount >= 1' ($dash.Status -eq 200 -and $null -ne $dashBody -and [int]$dashBody.overdueCount -ge 1) "overdueCount=$($dashBody.overdueCount)"

Write-Host "`n== Master data creation ==" -ForegroundColor Cyan
$hubRes = Call-Api POST '/hubs' @{
    hubCode = "SMKH$stamp"; hubName = "Smoke Test Hub $stamp"; city = 'Pune'
    address = '1 Test Road'; contactNumber = '8011112222'; manager = 'Test Manager'; capacity = 500
}
Check 'POST /hubs (create)' ($hubRes.Status -eq 201) "status=$($hubRes.Status) body=$($hubRes.Body)"
$hub = Json $hubRes

$custRes = Call-Api POST '/customers' @{
    customerCode = "SMKC$stamp"; name = "Smoke Customer $stamp"; phone = '9876500001'
    email = "smoke$stamp@example.com"; customerType = 'INDIVIDUAL'
    address = '2 Test Road'; city = 'Pune'
}
Check 'POST /customers (create)' ($custRes.Status -eq 201) "status=$($custRes.Status) body=$($custRes.Body)"
$cust = Json $custRes

$drvRes = Call-Api POST '/drivers' @{
    driverCode = "SMKD$stamp"; fullName = "Smoke Driver $stamp"; phone = '9876500002'
    licenceNumber = "MH12$stamp"; availabilityStatus = 'AVAILABLE'; hub = @{ hubId = $hub.hubId }
}
Check 'POST /drivers (create)' ($drvRes.Status -eq 201) "status=$($drvRes.Status) body=$($drvRes.Body)"
$drv = Json $drvRes

Write-Host "`n== Shipment rules ==" -ForegroundColor Cyan
$today = Get-Date -Format 'yyyy-MM-dd'
$later = (Get-Date).AddDays(5).ToString('yyyy-MM-dd')
$earlier = (Get-Date).AddDays(-5).ToString('yyyy-MM-dd')
$tracking = "SMKTRK$stamp"

$badDate = Call-Api POST '/shipments' @{
    trackingNumber = "SMKBAD$stamp"; customer = @{ customerId = $cust.customerId }
    originHub = @{ hubId = $hub.hubId }; destinationAddress = '3 Test Road'; destinationCity = 'Mumbai'
    createdDate = $today; expectedDeliveryDate = $earlier; weight = 2.5; service = 'STANDARD'; pieces = 1
}
Check 'Reject shipment where expected date < created date (400)' ($badDate.Status -eq 400) "status=$($badDate.Status) body=$($badDate.Body)"

$shipRes = Call-Api POST '/shipments' @{
    trackingNumber = $tracking; customer = @{ customerId = $cust.customerId }; driver = @{ driverId = $drv.driverId }
    originHub = @{ hubId = $hub.hubId }; destinationAddress = '3 Test Road'; destinationCity = 'Mumbai'
    createdDate = $today; expectedDeliveryDate = $later; weight = 2.5; service = 'EXPRESS'; pieces = 2
    notes = 'Smoke test shipment'
}
Check 'POST /shipments (create)' ($shipRes.Status -eq 201) "status=$($shipRes.Status) body=$($shipRes.Body)"
$ship = Json $shipRes
Check 'New shipment forced to REGISTERED' ($ship.shipmentStatus -eq 'REGISTERED') "status=$($ship.shipmentStatus)"

$dup = Call-Api POST '/shipments' @{
    trackingNumber = $tracking; customer = @{ customerId = $cust.customerId }
    originHub = @{ hubId = $hub.hubId }; destinationAddress = '3 Test Road'; destinationCity = 'Mumbai'
    createdDate = $today; expectedDeliveryDate = $later; weight = 1; service = 'STANDARD'; pieces = 1
}
Check 'Reject duplicate tracking number (409)' ($dup.Status -eq 409) "status=$($dup.Status) body=$($dup.Body)"

$missing = Call-Api GET '/shipments/999999'
Check 'Unknown shipment returns 404' ($missing.Status -eq 404) "status=$($missing.Status)"

Write-Host "`n== Tracking event rules ==" -ForegroundColor Cyan
$ev1 = Call-Api POST '/tracking-events' @{
    shipment = @{ shipmentId = $ship.shipmentId }; eventStatus = 'PICKED_UP'; hub = @{ hubId = $hub.hubId }
    eventDateTime = (Get-Date).AddMinutes(-30).ToString('s'); remarks = 'Picked up by driver'; updatedBy = 'smoke-test'
}
Check 'POST /tracking-events PICKED_UP (201)' ($ev1.Status -eq 201) "status=$($ev1.Status) body=$($ev1.Body)"
$event1 = Json $ev1

$afterPickup = Json (Call-Api GET "/shipments/$($ship.shipmentId)")
Check 'Shipment status synced to PICKED_UP' ($afterPickup.shipmentStatus -eq 'PICKED_UP') "status=$($afterPickup.shipmentStatus)"

$ev2 = Call-Api POST '/tracking-events' @{
    shipment = @{ shipmentId = $ship.shipmentId }; eventStatus = 'IN_TRANSIT'; hub = @{ hubId = $hub.hubId }
    eventDateTime = (Get-Date).AddMinutes(-10).ToString('s'); remarks = 'Departed hub'; updatedBy = 'smoke-test'
}
Check 'POST /tracking-events IN_TRANSIT (201)' ($ev2.Status -eq 201) "status=$($ev2.Status) body=$($ev2.Body)"

$backwards = Call-Api POST '/tracking-events' @{
    shipment = @{ shipmentId = $ship.shipmentId }; eventStatus = 'REGISTERED'; hub = @{ hubId = $hub.hubId }
    eventDateTime = (Get-Date).ToString('s'); remarks = 'Backwards attempt'; updatedBy = 'smoke-test'
}
Check 'Reject backwards status transition (400)' ($backwards.Status -eq 400) "status=$($backwards.Status) body=$($backwards.Body)"

$badStatus = Call-Api POST '/tracking-events' @{
    shipment = @{ shipmentId = $ship.shipmentId }; eventStatus = 'DELAYED'; hub = @{ hubId = $hub.hubId }
    eventDateTime = (Get-Date).ToString('s'); remarks = 'Retired status'; updatedBy = 'smoke-test'
}
Check 'Reject retired status DELAYED (400)' ($badStatus.Status -eq 400) "status=$($badStatus.Status) body=$($badStatus.Body)"

$corrNoRemarks = Call-Api PUT "/tracking-events/$($event1.eventId)" @{
    shipment = @{ shipmentId = $ship.shipmentId }; eventStatus = 'PICKED_UP'; hub = @{ hubId = $hub.hubId }
    eventDateTime = $event1.eventDateTime; remarks = ''; updatedBy = 'smoke-test'
}
Check 'Reject correction without remarks (400)' ($corrNoRemarks.Status -eq 400) "status=$($corrNoRemarks.Status) body=$($corrNoRemarks.Body)"

$corr = Call-Api PUT "/tracking-events/$($event1.eventId)" @{
    shipment = @{ shipmentId = $ship.shipmentId }; eventStatus = 'PICKED_UP'; hub = @{ hubId = $hub.hubId }
    eventDateTime = $event1.eventDateTime; remarks = 'Corrected pickup note'; updatedBy = 'smoke-test'
}
Check 'Correction with remarks accepted (200)' ($corr.Status -eq 200) "status=$($corr.Status) body=$($corr.Body)"
$corrEvent = Json $corr
Check 'Correction marks edited=true' ($corrEvent.edited -eq $true) "edited=$($corrEvent.edited)"

$timeline = Call-Api GET "/shipments/$tracking/timeline"
Check 'GET shipment timeline by tracking number (200)' ($timeline.Status -eq 200) "status=$($timeline.Status)"
$tl = Json $timeline
Check 'Timeline contains tracking history' ($tl.events.Count -ge 2) "events=$($tl.events.Count)"

Write-Host "`n== Delete guards ==" -ForegroundColor Cyan
$delLinkedCust = Call-Api DELETE "/customers/$($cust.customerId)"
Check 'Block customer delete when linked to shipments (409)' ($delLinkedCust.Status -eq 409) "status=$($delLinkedCust.Status) body=$($delLinkedCust.Body)"
$delLinkedDrv = Call-Api DELETE "/drivers/$($drv.driverId)"
Check 'Block driver delete when assigned to shipments (409)' ($delLinkedDrv.Status -eq 409) "status=$($delLinkedDrv.Status) body=$($delLinkedDrv.Body)"
$delLinkedHub = Call-Api DELETE "/hubs/$($hub.hubId)"
Check 'Block hub delete when linked to shipments/events (409)' ($delLinkedHub.Status -eq 409) "status=$($delLinkedHub.Status) body=$($delLinkedHub.Body)"
$delShip = Call-Api DELETE "/shipments/$($ship.shipmentId)"
Check 'Block shipment delete when tracking history exists (409)' ($delShip.Status -eq 409) "status=$($delShip.Status) body=$($delShip.Body)"

Write-Host "`n== Summary ==" -ForegroundColor Cyan
Write-Host "PASSED: $script:pass  FAILED: $script:fail"
if ($script:fail -gt 0) { exit 1 }
exit 0
