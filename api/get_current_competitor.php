<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

$database = new Database();
$db = $database->getConnection();

try {
    // 获取当前正在评分的选手
    $query = "SELECT * FROM competitors WHERE status = 'scoring' ORDER BY created_at ASC LIMIT 1";
    $stmt = $db->prepare($query);
    $stmt->execute();
    
    $competitor = $stmt->fetch(PDO::FETCH_ASSOC);
    
    if ($competitor) {
        echo json_encode(array(
            "success" => true,
            "competitor" => $competitor
        ));
    } else {
        echo json_encode(array(
            "success" => false,
            "message" => "当前没有正在评分的选手"
        ));
    }
} catch (Exception $e) {
    echo json_encode(array(
        "success" => false,
        "message" => "服务器错误: " . $e->getMessage()
    ));
}
?>