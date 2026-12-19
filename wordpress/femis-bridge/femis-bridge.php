<?php
/**
 * Plugin Name: FEMIS Bridge
 * Description: Lets the femisbd.com storefront place cash-on-delivery orders in WooCommerce and look up order status. Prices, stock and delivery charges are always worked out here, never trusted from the browser.
 * Version: 1.3.0
 * Requires Plugins: woocommerce
 */

if (!defined('ABSPATH')) exit;

/* ------------------------------------------------------------------ */
/* Settings. Keep in step with lib/config.ts in the storefront.        */
/* ------------------------------------------------------------------ */

function femis_settings() {
    return [
        'origins'   => ['https://femisbd.com', 'https://www.femisbd.com', 'http://localhost:3000'],
        'areas'     => [
            'khulna'  => ['label' => 'Inside Khulna city', 'charge' => 80],
            'dhaka'   => ['label' => 'Inside Dhaka city',  'charge' => 130],
            'outside' => ['label' => 'Outside Dhaka city', 'charge' => 150],
        ],
        'free_over' => 3000,  // 0 = never free
        'add_on'    => ['enabled' => true, 'name' => 'Gift box', 'price' => 200],
        'max_qty'   => 20,
        'rate'      => ['orders' => 3, 'minutes' => 10], // per phone number
    ];
}

/* ------------------------------------------------------------------ */
/* CORS: only the storefront may call the FEMIS endpoints from a page. */
/* ------------------------------------------------------------------ */

add_filter('rest_pre_serve_request', function ($served, $result, $request) {
    if (strpos($request->get_route(), '/femis/v1/') !== 0) return $served;
    $origin = get_http_origin();
    if ($origin && in_array($origin, femis_settings()['origins'], true)) {
        header('Access-Control-Allow-Origin: ' . $origin);
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type');
        header('Vary: Origin', false);
    }
    return $served;
}, 20, 3);

add_action('rest_api_init', function () {
    register_rest_route('femis/v1', '/order', [
        'methods'             => 'POST',
        'callback'            => 'femis_place_order',
        'permission_callback' => '__return_true',
    ]);
    register_rest_route('femis/v1', '/links', [
        'methods'             => 'GET',
        'callback'            => 'femis_links',
        'permission_callback' => '__return_true',
    ]);
    register_rest_route('femis/v1', '/track', [
        'methods'             => 'GET',
        'callback'            => 'femis_track',
        'permission_callback' => '__return_true',
    ]);
});

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function femis_clean_phone($v) {
    // Bangla digits (০-৯) typed on a Bangla keyboard become English digits.
    $v = strtr((string) $v, ['০' => '0', '১' => '1', '২' => '2', '৩' => '3', '৪' => '4', '৫' => '5', '৬' => '6', '৭' => '7', '৮' => '8', '৯' => '9']);
    $v = preg_replace('/[^0-9+]/', '', $v);
    if (strpos($v, '00880') === 0) $v = '+' . substr($v, 2);
    if (strpos($v, '+880') === 0) $v = '0' . substr($v, 4);
    if (strpos($v, '880') === 0 && strlen($v) === 13) $v = '0' . substr($v, 3);
    return $v;
}

function femis_is_bd_mobile($v) {
    return (bool) preg_match('/^01[3-9]\d{8}$/', $v);
}

// Value of a product's custom attribute, e.g. "Advance" or "Ship days".
function femis_attr($product, $name) {
    foreach ($product->get_attributes() as $attr) {
        $label = $attr->is_taxonomy() ? wc_attribute_label($attr->get_name()) : $attr->get_name();
        if (strtolower(trim($label)) !== strtolower($name)) continue;
        $values = $attr->is_taxonomy()
            ? wc_get_product_terms($product->get_id(), $attr->get_name(), ['fields' => 'names'])
            : $attr->get_options();
        return isset($values[0]) ? trim($values[0]) : '';
    }
    return '';
}

function femis_is_preorder($product) {
    return has_term('pre-order', 'product_tag', $product->get_id());
}

function femis_client_ip() {
    return class_exists('WC_Geolocation') ? WC_Geolocation::get_ip_address() : ($_SERVER['REMOTE_ADDR'] ?? '');
}

function femis_fail($errors, $status = 400) {
    return new WP_REST_Response(['ok' => false, 'errors' => $errors], $status);
}

/* ------------------------------------------------------------------ */
/* POST /wp-json/femis/v1/order                                        */
/* ------------------------------------------------------------------ */

function femis_place_order(WP_REST_Request $req) {
    $s = femis_settings();
    $p = $req->get_json_params() ?: [];

    $name    = sanitize_text_field($p['name'] ?? '');
    $phone   = femis_clean_phone($p['phone'] ?? '');
    $address = sanitize_textarea_field($p['address'] ?? '');
    $area    = sanitize_key($p['area'] ?? '');
    $note    = sanitize_textarea_field($p['note'] ?? '');
    $trx     = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', (string) ($p['trxId'] ?? '')));
    $method  = (($p['payMethod'] ?? '') === 'nagad') ? 'Nagad' : 'bKash';
    $add_on  = !empty($p['addOn']) && $s['add_on']['enabled'];
    $lines   = is_array($p['lines'] ?? null) ? $p['lines'] : [];

    $errors = [];
    if (mb_strlen(trim($name)) < 2) $errors['name'] = 'Please enter your full name.';
    if (!femis_is_bd_mobile($phone)) $errors['phone'] = 'সঠিক বাংলাদেশি মোবাইল নাম্বার দিন (যেমন 01712345678)।';
    if (mb_strlen(trim($address)) < 10) $errors['address'] = 'Please enter your full address with area and district.';
    if (!isset($s['areas'][$area])) $errors['area'] = 'Choose a delivery area.';
    if (!$lines) $errors['lines'] = 'Your cart is empty.';
    if ($errors) return femis_fail($errors);

    // Spam guard: a few orders per phone number in a short time.
    $rate_key = 'femis_rate_' . md5($phone);
    $count = (int) get_transient($rate_key);
    if ($count >= $s['rate']['orders']) {
        return femis_fail(['form' => 'Too many orders from this number. Please wait a few minutes or message us on WhatsApp.'], 429);
    }

    // Check every line against the real product.
    $items = [];
    $subtotal = 0;
    $advance = 0;
    foreach ($lines as $line) {
        $product = wc_get_product(absint($line['wcId'] ?? 0));
        $qty = max(1, min($s['max_qty'], absint($line['qty'] ?? 1)));
        if (!$product || $product->get_status() !== 'publish' || !$product->is_purchasable()) {
            return femis_fail(['lines' => 'One item in your cart is no longer available. Please refresh the page.']);
        }
        $pre = femis_is_preorder($product);
        if (!$pre) {
            if (!$product->is_in_stock()) {
                return femis_fail(['lines' => $product->get_name() . ' just sold out. Please remove it from your cart.']);
            }
            if ($product->managing_stock() && $product->get_stock_quantity() !== null && $product->get_stock_quantity() < $qty) {
                return femis_fail(['lines' => 'Only ' . max(0, $product->get_stock_quantity()) . ' left of ' . $product->get_name() . '.']);
            }
        }
        $price = (float) $product->get_price();
        $subtotal += $price * $qty;
        if ($pre) $advance += ((int) femis_attr($product, 'Advance')) * $qty;
        $items[] = [
            'product' => $product,
            'qty'     => $qty,
            'colour'  => sanitize_text_field($line['colour'] ?? ''),
            'size'    => sanitize_text_field($line['size'] ?? ''),
            'pre'     => $pre,
            'ship'    => $pre ? femis_attr($product, 'Ship days') : '',
        ];
    }

    if ($advance > 0 && strlen($trx) < 6) {
        return femis_fail(['trxId' => 'সঠিক Transaction ID দিন।']);
    }

    $add_on_price = $add_on ? (float) $s['add_on']['price'] : 0;
    $free = $s['free_over'] > 0 && $subtotal >= $s['free_over'];
    $delivery = $free ? 0 : (float) $s['areas'][$area]['charge'];
    $total = $subtotal + $add_on_price + $delivery;
    $on_delivery = $total - $advance;

    try {
        $order = wc_create_order();
        foreach ($items as $it) {
            $item_id = $order->add_product($it['product'], $it['qty']);
            $item = $order->get_item($item_id);
            if ($it['colour'] !== '') $item->add_meta_data('Colour', $it['colour'], true);
            if ($it['size'] !== '') $item->add_meta_data('Size', $it['size'], true);
            if ($it['pre']) $item->add_meta_data('Pre-order', $it['ship'] ? 'Ships in ' . $it['ship'] . ' days' : 'Yes', true);
            $item->save();
        }

        $ship = new WC_Order_Item_Shipping();
        $ship->set_method_title('Delivery: ' . $s['areas'][$area]['label'] . ($free ? ' (free)' : ''));
        $ship->set_method_id('flat_rate');
        $ship->set_total($delivery);
        $order->add_item($ship);

        if ($add_on_price > 0) {
            $fee = new WC_Order_Item_Fee();
            $fee->set_name($s['add_on']['name']);
            $fee->set_amount($add_on_price);
            $fee->set_total($add_on_price);
            $fee->set_tax_status('none');
            $order->add_item($fee);
        }

        $address_fields = [
            'first_name' => $name,
            'phone'      => $phone,
            'address_1'  => $address,
            'city'       => $s['areas'][$area]['label'],
            'country'    => 'BD',
        ];
        $order->set_address($address_fields, 'billing');
        unset($address_fields['phone']);
        $order->set_address($address_fields, 'shipping');

        $order->set_payment_method('cod');
        $order->set_payment_method_title('Cash on delivery');
        $order->set_customer_note($note);
        $order->set_created_via('femis-storefront');
        $order->set_customer_ip_address(femis_client_ip());
        $order->set_customer_user_agent(substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 250));

        $order->update_meta_data('_femis_area', $area);
        $order->update_meta_data('_femis_advance', $advance);
        $order->update_meta_data('_femis_on_delivery', $on_delivery);
        if ($trx) $order->update_meta_data('_femis_trx_id', $trx);
        if ($advance > 0) $order->update_meta_data('_femis_pay_method', $method);
        $order->update_meta_data('_ecomdrive_checkout_ip_snapshot', femis_client_ip());

        // Ad tracking, so server-side events (Ecomdrive / Meta) can match the buyer.
        $tracking = is_array($p['tracking'] ?? null) ? $p['tracking'] : [];
        foreach (['fbp', 'fbc'] as $k) {
            if (!empty($tracking[$k])) $order->update_meta_data($k, sanitize_text_field($tracking[$k]));
        }
        if ($tracking) $order->update_meta_data('_femis_tracking', wp_json_encode($tracking));
        if (!empty($p['uid'])) $order->update_meta_data('ecomdrive_uuid', sanitize_text_field($p['uid']));

        $order->calculate_totals(false);
        $order->set_status('processing', 'Order placed on femisbd.com.');
        $order->save();

        if ($advance > 0) {
            $order->add_order_note(sprintf('Pre-order advance ৳%s by %s (Send Money to the personal number), transaction ID %s (check it before confirming). Collect ৳%s on delivery.', number_format($advance), $method, $trx, number_format($on_delivery)));
        }
        wc_reduce_stock_levels($order->get_id());
    } catch (Throwable $e) {
        return femis_fail(['form' => 'We could not save your order. Please try again or order on WhatsApp.'], 500);
    }

    set_transient($rate_key, $count + 1, $s['rate']['minutes'] * MINUTE_IN_SECONDS);

    return new WP_REST_Response([
        'ok'    => true,
        'order' => [
            'id'     => (string) $order->get_order_number(),
            'demo'   => false,
            'totals' => ['total' => (float) $order->get_total(), 'advance' => $advance, 'onDelivery' => (float) $order->get_total() - $advance],
        ],
    ], 200);
}

/* ------------------------------------------------------------------ */
/* GET /wp-json/femis/v1/track?q=01XXXXXXXXX or order number           */
/* ------------------------------------------------------------------ */

function femis_track(WP_REST_Request $req) {
    $q = trim((string) $req->get_param('q'));
    $phone = femis_clean_phone($q);
    $orders = [];
    if (femis_is_bd_mobile($phone)) {
        $orders = wc_get_orders(['billing_phone' => $phone, 'limit' => 5, 'orderby' => 'date', 'order' => 'DESC']);
    } elseif (ctype_digit(ltrim($q, '#'))) {
        $o = wc_get_order((int) ltrim($q, '#'));
        if ($o) $orders = [$o];
    }
    $out = [];
    foreach ($orders as $o) {
        $out[] = [
            'id'     => (string) $o->get_order_number(),
            'status' => wc_get_order_status_name($o->get_status()),
            'date'   => $o->get_date_created() ? $o->get_date_created()->date_i18n('j M Y') : '',
            'total'  => (float) $o->get_total(),
            'items'  => array_values(array_map(fn($i) => $i->get_name() . ' × ' . $i->get_quantity(), $o->get_items())),
        ];
    }
    return new WP_REST_Response(['ok' => true, 'orders' => $out], 200);
}

/* ------------------------------------------------------------------ */
/* Auto rebuild: when products change, ask GitHub to rebuild the site. */
/* The GitHub token is entered in Settings → FEMIS Site (never in code)*/
/* ------------------------------------------------------------------ */

const FEMIS_REPO = 'femisbd/femis-store';

function femis_request_rebuild($reason = 'products-changed') {
    $token = trim((string) get_option('femis_github_token', ''));
    if ($token === '') return new WP_Error('no_token', 'No GitHub token saved yet.');
    $res = wp_remote_post('https://api.github.com/repos/' . FEMIS_REPO . '/dispatches', [
        'timeout' => 15,
        'headers' => [
            'Authorization'        => 'Bearer ' . $token,
            'Accept'               => 'application/vnd.github+json',
            'X-GitHub-Api-Version' => '2022-11-28',
            'User-Agent'           => 'FEMIS-Bridge',
        ],
        'body' => wp_json_encode(['event_type' => 'products-changed', 'client_payload' => ['reason' => $reason]]),
    ]);
    $code = is_wp_error($res) ? 0 : wp_remote_retrieve_response_code($res);
    update_option('femis_last_rebuild', ['time' => time(), 'code' => $code, 'reason' => $reason], false);
    if ($code !== 204) {
        return new WP_Error('github', is_wp_error($res) ? $res->get_error_message() : 'GitHub answered ' . $code . ': ' . wp_remote_retrieve_body($res));
    }
    return true;
}

// Collect changes during one admin request and send one rebuild at the end of it.
$GLOBALS['femis_rebuild_pending'] = false;
function femis_mark_changed() { $GLOBALS['femis_rebuild_pending'] = true; }

add_action('woocommerce_new_product', 'femis_mark_changed');
add_action('woocommerce_update_product', 'femis_mark_changed');
add_action('woocommerce_product_set_stock', 'femis_mark_changed');
add_action('woocommerce_product_set_stock_status', 'femis_mark_changed');
add_action('created_product_cat', 'femis_mark_changed');
add_action('edited_product_cat', 'femis_mark_changed');
foreach (['trashed_post', 'untrashed_post', 'deleted_post'] as $hook) {
    add_action($hook, function ($post_id) {
        if (get_post_type($post_id) === 'product') femis_mark_changed();
    });
}

add_action('shutdown', function () {
    if (empty($GLOBALS['femis_rebuild_pending'])) return;
    // Orders placed by customers also change stock; only rebuild for those when stock runs out.
    if (defined('REST_REQUEST') && REST_REQUEST && !is_user_logged_in()) return;
    femis_request_rebuild('product saved');
});

// A sold-out product must disappear from "in stock" quickly, even when a customer's order caused it.
add_action('woocommerce_product_set_stock_status', function ($product_id, $status) {
    if ($status === 'outofstock') femis_request_rebuild('sold out');
}, 10, 2);

/* Settings page: Settings → FEMIS Site */

add_action('admin_menu', function () {
    add_options_page('FEMIS Site', 'FEMIS Site', 'manage_options', 'femis-site', 'femis_settings_page');
});

function femis_settings_page() {
    if (!current_user_can('manage_options')) return;
    $msg = '';
    if (isset($_POST['femis_save']) && check_admin_referer('femis_site')) {
        $tok = trim(sanitize_text_field(wp_unslash($_POST['femis_github_token'] ?? '')));
        if ($tok !== '') update_option('femis_github_token', $tok, false);
        $msg = 'Saved.';
    }
    if (isset($_POST['femis_rebuild']) && check_admin_referer('femis_site')) {
        $r = femis_request_rebuild('button in WordPress');
        $msg = is_wp_error($r) ? 'Could not start the update: ' . esc_html($r->get_error_message()) : 'Update started. The site will show the changes in about 3 minutes.';
    }
    $has = get_option('femis_github_token', '') !== '';
    $last = get_option('femis_last_rebuild');
    ?>
    <div class="wrap">
        <h1>FEMIS Site</h1>
        <?php if ($msg) echo '<div class="notice notice-info"><p>' . esc_html($msg) . '</p></div>'; ?>
        <p>femisbd.com is rebuilt automatically about 3 minutes after you add, edit, hide or delete a product. You can also start it by hand below.</p>
        <form method="post">
            <?php wp_nonce_field('femis_site'); ?>
            <table class="form-table">
                <tr>
                    <th><label for="femis_github_token">GitHub token</label></th>
                    <td>
                        <input type="password" id="femis_github_token" name="femis_github_token" class="regular-text" autocomplete="off" placeholder="<?php echo $has ? 'Saved (hidden). Paste a new one to replace it.' : 'github_pat_…'; ?>">
                        <p class="description">Fine-grained token for <?php echo esc_html(FEMIS_REPO); ?> with "Contents: Read and write". Status: <strong><?php echo $has ? 'saved' : 'not set'; ?></strong></p>
                    </td>
                </tr>
            </table>
            <p>
                <button class="button button-primary" name="femis_save" value="1">Save</button>
                <button class="button" name="femis_rebuild" value="1">Update the site now</button>
            </p>
        </form>
        <?php if ($last) : ?>
            <p class="description">Last update request: <?php echo esc_html(date_i18n('j M Y, g:i a', $last['time'])); ?> (<?php echo esc_html($last['reason']); ?>) — <?php echo $last['code'] === 204 ? 'accepted by GitHub' : 'failed, code ' . esc_html((string) $last['code']); ?></p>
        <?php endif; ?>
    </div>
    <?php
}

/* ------------------------------------------------------------------ */
/* GET /wp-json/femis/v1/links : "Complete the look" for each product */
/* From Product data → Linked Products: Cross-sells first, then Upsells */
/* ------------------------------------------------------------------ */

function femis_links() {
    $out = [];
    $ids = wc_get_products(['status' => 'publish', 'limit' => -1, 'return' => 'ids']);
    foreach ($ids as $id) {
        $p = wc_get_product($id);
        if (!$p) continue;
        $slugs = [];
        foreach (array_merge($p->get_cross_sell_ids(), $p->get_upsell_ids()) as $lid) {
            $l = wc_get_product($lid);
            if ($l && $l->get_status() === 'publish' && $l->get_id() !== $p->get_id()) $slugs[] = $l->get_slug();
        }
        if ($slugs) $out[$p->get_slug()] = array_values(array_unique($slugs));
    }
    return new WP_REST_Response(['ok' => true, 'links' => $out], 200);
}
