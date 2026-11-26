<?php
/**
 * Plugin Name:       Welcly Chatbot
 * Plugin URI:        https://welcly.vercel.app
 * Description:       Adds your Welcly chatbot to every page. It answers visitors from your own website's pages, and says it doesn't know when your site doesn't say.
 * Version:           1.0.0
 * Requires at least: 6.0
 * Requires PHP:      7.4
 * Author:            Welcly
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       welcly
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

const WELCLY_OPTION = 'welcly_chatbot_id';

/** Where the widget script is served from. Filterable for testing. */
function welcly_app_url() {
	return untrailingslashit( apply_filters( 'welcly_app_url', 'https://welcly.vercel.app' ) );
}

/** Chatbot IDs are lowercase letters, numbers and dashes, like "northbank-coffee-0d81c3c9". */
function welcly_sanitize_id( $value ) {
	$value = strtolower( trim( (string) $value ) );
	// Accept a pasted link such as https://welcly.vercel.app/a/northbank-coffee-0d81c3c9.
	if ( preg_match( '~/a/([a-z0-9-]{1,90})~', $value, $m ) ) {
		$value = $m[1];
	}
	return preg_match( '/^[a-z0-9-]{1,90}$/', $value ) ? $value : '';
}

add_action(
	'admin_init',
	function () {
		register_setting(
			'welcly',
			WELCLY_OPTION,
			array(
				'type'              => 'string',
				'sanitize_callback' => 'welcly_sanitize_id',
				'default'           => '',
			)
		);
	}
);

add_action(
	'admin_menu',
	function () {
		add_options_page( 'Welcly Chatbot', 'Welcly Chatbot', 'manage_options', 'welcly', 'welcly_settings_page' );
	}
);

function welcly_settings_page() {
	if ( ! current_user_can( 'manage_options' ) ) {
		return;
	}
	$id = get_option( WELCLY_OPTION, '' );
	?>
	<div class="wrap">
		<h1><?php esc_html_e( 'Welcly Chatbot', 'welcly' ); ?></h1>
		<p><?php esc_html_e( 'Paste your chatbot ID or its public link. You will find both in your Welcly Studio, under "Put it on your site".', 'welcly' ); ?></p>
		<form method="post" action="options.php">
			<?php settings_fields( 'welcly' ); ?>
			<table class="form-table" role="presentation">
				<tr>
					<th scope="row"><label for="welcly_chatbot_id"><?php esc_html_e( 'Chatbot ID', 'welcly' ); ?></label></th>
					<td>
						<input name="<?php echo esc_attr( WELCLY_OPTION ); ?>" id="welcly_chatbot_id" type="text" class="regular-text" value="<?php echo esc_attr( $id ); ?>" placeholder="northbank-coffee-0d81c3c9" />
						<p class="description"><?php esc_html_e( 'Leave it empty to remove the chatbot from your site.', 'welcly' ); ?></p>
					</td>
				</tr>
			</table>
			<?php submit_button(); ?>
		</form>
		<?php if ( $id ) : ?>
			<p>
				<?php esc_html_e( 'The chat button now shows in the corner of every page. In your Welcly Studio, press "Check my site" to confirm it is live.', 'welcly' ); ?>
			</p>
		<?php endif; ?>
	</div>
	<?php
}

add_action(
	'wp_footer',
	function () {
		$id = welcly_sanitize_id( get_option( WELCLY_OPTION, '' ) );
		if ( ! $id || is_admin() ) {
			return;
		}
		printf(
			'<script src="%s" data-chatbot="%s" defer></script>' . "\n",
			esc_url( welcly_app_url() . '/embed.js' ),
			esc_attr( $id )
		);
	}
);

add_filter(
	'plugin_action_links_' . plugin_basename( __FILE__ ),
	function ( $links ) {
		array_unshift( $links, '<a href="' . esc_url( admin_url( 'options-general.php?page=welcly' ) ) . '">' . esc_html__( 'Settings', 'welcly' ) . '</a>' );
		return $links;
	}
);
